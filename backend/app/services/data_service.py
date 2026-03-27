import logging
import os
import io
from typing import Any, Dict, List
from uuid import uuid4

from google.cloud import storage
import numpy as np
import pandas as pd
from fastapi import HTTPException

from app.models.documents import DataSourceDocument

logger = logging.getLogger(__name__)

class DataService:
    def __init__(self):
            # Force load the .env file explicitly (for local dev)
            from dotenv import load_dotenv
            load_dotenv() 
            
            self.bucket_name = os.getenv("GCS_BUCKET_NAME")
            cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS")
            
            # 1. Check if we are local (has JSON key) or in Production (Cloud Run)
            if cred_path and os.path.exists(cred_path):
                print("🚀 Local Dev: Using JSON Key")
                self.client = storage.Client.from_service_account_json(cred_path)
            else:
                print("☁️ Production: Using Cloud Run Default Credentials")
                # This works automatically inside Google Cloud without a password file!
                self.client = storage.Client() 
                
            self.bucket = self.client.bucket(self.bucket_name) if self.bucket_name else None

    def _json_safe(self, obj: Any) -> Any:
        """Convert NaN/Inf values to None for JSON-safe responses."""
        if isinstance(obj, dict):
            return {k: self._json_safe(v) for k, v in obj.items()}
        if isinstance(obj, list):
            return [self._json_safe(v) for v in obj]
        if isinstance(obj, (float, np.float64, np.float32)):
            if np.isnan(obj) or np.isinf(obj):
                return None
        return obj

    async def _get_source_or_raise(self, source_id: str) -> DataSourceDocument:
        source = await DataSourceDocument.get(source_id)
        if not source:
            raise HTTPException(status_code=404, detail="Source not found")
        return await self._ensure_history(source)

    async def _ensure_history(self, source: DataSourceDocument) -> DataSourceDocument:
        """
        Backward-compatible protection for legacy records:
        - reconstruct file_versions if empty
        - clamp/fix invalid current_version_idx
        """
        changed = False

        if not source.file_versions:
            source.file_versions = [source.file_path] if source.file_path else []
            source.current_version_idx = 0
            changed = True

        elif source.current_version_idx < 0 or source.current_version_idx >= len(source.file_versions):
            if source.file_path in source.file_versions:
                source.current_version_idx = source.file_versions.index(source.file_path)
            else:
                source.current_version_idx = len(source.file_versions) - 1
                source.file_path = source.file_versions[source.current_version_idx]
            changed = True

        if changed:
            await source.save()

        return source

    def _get_active_file_path(self, source: DataSourceDocument) -> str:
        """Returns the active Blob Name in GCS."""
        if not source.file_versions:
            return source.file_path
        return source.file_versions[source.current_version_idx]

    def _build_versioned_path(self, current_path: str) -> str:
        """Generates a new unique Blob Name for version history."""
        version_id = uuid4().hex[:6]
        base, ext = os.path.splitext(current_path)
        clean_base = base.rsplit("_v_", 1)[0]
        return f"{clean_base}_v_{version_id}{ext}"

    def _write_dataframe(self, df: pd.DataFrame, blob_name: str) -> None:
        """Streams a Pandas DataFrame directly to Google Cloud Storage."""
        if not self.bucket:
            raise HTTPException(status_code=500, detail="GCS Bucket not configured.")
            
        ext = os.path.splitext(blob_name)[1].lower()
        output = io.BytesIO()

        if ext == ".csv":
            df.to_csv(output, index=False)
            content_type = "text/csv"
        elif ext in [".xlsx", ".xls"]:
            df.to_excel(output, index=False)
            content_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        elif ext == ".json":
            df.to_json(output, orient="records")
            content_type = "application/json"
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported file type: {ext}")

        # Upload byte stream to GCS
        blob = self.bucket.blob(blob_name)
        blob.upload_from_string(output.getvalue(), content_type=content_type)

    def _read_dataframe(self, blob_name: str, source: DataSourceDocument = None) -> pd.DataFrame:
        """Downloads a file from GCS into memory and returns a DataFrame."""
        if not self.bucket:
            raise HTTPException(status_code=500, detail="GCS Bucket not configured.")

        blob = self.bucket.blob(blob_name)
        if not blob.exists():
            raise HTTPException(status_code=404, detail=f"File {blob_name} missing in cloud storage.")
        
        # Download data directly into RAM
        data = blob.download_as_bytes()
        ext = os.path.splitext(blob_name)[1].lower()

        if ext == ".csv":
            return pd.read_csv(io.BytesIO(data), sep=None, engine="python", on_bad_lines="skip")
        elif ext in [".xlsx", ".xls"]:
            sheet_name = getattr(source, "selected_sheet", 0) if source else 0
            return pd.read_excel(io.BytesIO(data), sheet_name=sheet_name)
        elif ext == ".json":
            return pd.read_json(io.BytesIO(data))
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format in storage")

    async def store_uploaded_data(
        self,
        df: pd.DataFrame,
        user_id: str,
        filename: str,
        **kwargs,
    ):
        workspace_id = kwargs.get("workspace_id")
        file_path = kwargs.get("file_path") # This should now be the UUID/Blob name
        title = kwargs.get("title") or os.path.splitext(filename)[0]
        description = kwargs.get("description")

        ext = os.path.splitext(filename)[1].lower().replace(".", "")
        detected_file_type = ext if ext in ["csv", "xlsx", "xls", "json"] else "csv"
        file_type = kwargs.get("file_type", detected_file_type)

        new_source = DataSourceDocument(
            user_id=user_id,
            workspace_id=workspace_id,
            filename=filename,
            title=title,
            description=description,
            file_path=file_path,
            file_versions=[file_path] if file_path else [],
            file_type=file_type,
            row_count=len(df),
            column_names=df.columns.tolist(),
            selected_sheet=kwargs.get("selected_sheet", 0),
        )

        await new_source.insert()
        return new_source

    def get_data_summary(self, df: pd.DataFrame) -> dict:
        """Generate a lightweight dataframe summary for the frontend."""
        try:
            return {
                "rowCount": len(df),
                "columnCount": len(df.columns),
                "columns": df.columns.tolist(),
                "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
                "memoryUsage": f"{df.memory_usage(deep=True).sum() / 1024:.2f} KB",
            }
        except Exception as e:
            logger.exception("Summary generation failed: %s", e)
            return {}

    async def process_data(self, source_id: str, operations: List[str], configs: Dict[str, Any]):
        source = await self._get_source_or_raise(source_id)
        active_blob = self._get_active_file_path(source)
        
        # Stream file from GCP into Pandas
        df = self._read_dataframe(active_blob, source)

        initial_rows = len(df)
        initial_cells = df.count().sum()

        dispatch = {
            "remove-duplicates": self._op_remove_duplicates,
            "trim-whitespace": self._op_trim_whitespace,
            "add-column": self._op_add_column,
            "percentage-change": self._op_percentage_change,
            "fill-missing": self._op_fill_missing,
            "aggregate": self._op_aggregate,
            "normalize-text": self._op_normalize_text,
        }

        for op_id in operations:
            if op_id in dispatch:
                try:
                    df = dispatch[op_id](df, configs.get(op_id, {}))
                except Exception as e:
                    logger.error("Operation %s failed: %s", op_id, e)
                    continue

        # Save the new state
        await self.apply_action(source_id, df)

        rows_after = len(df)
        rows_deleted = initial_rows - rows_after
        cells_after = df.count().sum()
        values_modified = abs(cells_after - initial_cells)
        impact_score = rows_deleted if rows_deleted > 0 else values_modified

        return {
            "processed_data": self._json_safe(df.head(100).to_dict(orient="records")),
            "summary": {
                "columns": df.columns.tolist(),
                "rows": rows_after,
                "rows_affected": impact_score,
                "details": (
                    f"Processed {len(operations)} operations. "
                    f"{rows_deleted} rows removed, {values_modified} values updated."
                ),
            },
            "status": "success",
        }

    # --- Data Operations (Pandas Logic Remains Unchanged) ---

    def _op_fill_missing(self, df: pd.DataFrame, config: dict) -> pd.DataFrame:
        cols = config.get("columns", [])
        skew_threshold = config.get("skew_threshold", 1)

        for c in cols:
            if c not in df.columns: continue
            series = df[c]

            if series.isna().all():
                df[c] = series.fillna("Unknown")
                continue

            if pd.api.types.is_numeric_dtype(series):
                skewness = series.dropna().skew()
                fill_value = series.median() if abs(skewness) > skew_threshold else series.mean()
                df[c] = series.fillna(fill_value)
            else:
                mode_vals = series.mode()
                fill_value = mode_vals.iloc[0] if not mode_vals.empty else "Unknown"
                df[c] = series.fillna(fill_value)

        return df

    def _op_normalize_text(self, df: pd.DataFrame, config: dict) -> pd.DataFrame:
        cols = config.get("columns", [])
        case = config.get("case", "lower")
        trim = config.get("trim", True)
        collapse_spaces = config.get("collapseSpaces", True)
        remove_punct = config.get("removePunctuation", False)

        for c in cols:
            if c not in df.columns: continue
            if not pd.api.types.is_string_dtype(df[c]): continue

            s = df[c]
            if trim: s = s.str.strip()
            if collapse_spaces: s = s.str.replace(r"\s+", " ", regex=True)
            if remove_punct: s = s.str.replace(r"[^\w\s]", "", regex=True)
            if case == "lower": s = s.str.lower()
            elif case == "upper": s = s.str.upper()
            elif case == "title": s = s.str.title()
            df[c] = s

        return df

    def _op_remove_duplicates(self, df: pd.DataFrame, config: dict) -> pd.DataFrame:
        cols = config.get("columns")
        keep = config.get("keep", "first")

        if not cols: return df.drop_duplicates(keep=keep)
        valid_cols = [c for c in cols if c in df.columns]
        if not valid_cols: return df.drop_duplicates(keep=keep)

        return df.drop_duplicates(subset=valid_cols, keep=keep)

    def _op_trim_whitespace(self, df: pd.DataFrame, config: dict) -> pd.DataFrame:
        cols = config.get("columns", [])
        for c in cols:
            if c not in df.columns: continue
            if pd.api.types.is_string_dtype(df[c]):
                df[c] = df[c].str.strip()
        return df

    def _op_add_column(self, df: pd.DataFrame, config: dict) -> pd.DataFrame:
        new_name = config.get("newColumnName", "new_col")
        cols = config.get("columns", [])
        method = config.get("method", "sum")
        fillna = config.get("fillna", None)

        valid_cols = [c for c in cols if c in df.columns]
        if not valid_cols:
            df[new_name] = None
            return df

        numeric_df = df[valid_cols].apply(pd.to_numeric, errors="coerce")

        if method == "mean": result = numeric_df.mean(axis=1)
        elif method == "max": result = numeric_df.max(axis=1)
        elif method == "min": result = numeric_df.min(axis=1)
        else: result = numeric_df.sum(axis=1)

        if fillna is not None: result = result.fillna(fillna)
        df[new_name] = result
        return df

    def _op_percentage_change(self, df: pd.DataFrame, config: dict) -> pd.DataFrame:
        new_name = config.get("newColumnName", "pct_change")
        base = config.get("baseColumn")
        compare = config.get("compareColumn")
        round_to = config.get("round", 2)
        fillna = config.get("fillna", None)
        absolute = config.get("absolute", False)

        if not base or not compare: return df
        if base not in df.columns or compare not in df.columns: return df

        b_vals = pd.to_numeric(df[base], errors="coerce")
        c_vals = pd.to_numeric(df[compare], errors="coerce")
        denom = b_vals.replace(0, np.nan)
        pct = ((c_vals - b_vals) / denom) * 100

        if absolute: pct = pct.abs()
        if round_to is not None: pct = pct.round(round_to)
        if fillna is not None: pct = pct.fillna(fillna)

        df[new_name] = pct
        return df

    def _op_aggregate(self, df: pd.DataFrame, config: dict) -> pd.DataFrame:
        group_col = config.get("groupByColumn")
        target_cols = config.get("columns", [])
        agg_type = config.get("aggregationType", "sum")
        keep_rows = config.get("keepRows", False)

        if not group_col or group_col not in df.columns: return df
        valid_cols = [c for c in target_cols if c in df.columns]
        if not valid_cols: return df

        grouped = df.groupby(group_col)

        if keep_rows:
            for c in valid_cols: df[f"{c}_{agg_type}"] = grouped[c].transform(agg_type)
            return df

        try:
            result = grouped[valid_cols].agg(agg_type)
        except Exception:
            return df

        return result.reset_index()

    # --- End Operations ---

    async def record_new_state(self, source: DataSourceDocument, new_blob_name: str):
        source = await self._ensure_history(source)

        if source.current_version_idx < len(source.file_versions) - 1:
            source.file_versions = source.file_versions[: source.current_version_idx + 1]

        source.file_versions.append(new_blob_name)
        source.current_version_idx = len(source.file_versions) - 1

        if len(source.file_versions) > 11:
            source.file_versions.pop(0)
            source.current_version_idx -= 1

        await source.save()

    async def navigate_history(self, source_id: str, direction: str):
        source = await self._get_source_or_raise(source_id)

        if direction == "undo" and source.current_version_idx > 0:
            source.current_version_idx -= 1
        elif direction == "redo" and source.current_version_idx < len(source.file_versions) - 1:
            source.current_version_idx += 1
        else:
            return {
                "status": "no_change",
                "current_path": self._get_active_file_path(source),
            }

        source.file_path = self._get_active_file_path(source)
        await source.save()

        return {
            "status": "success",
            "current_path": source.file_path,
            "can_undo": source.current_version_idx > 0,
            "can_redo": source.current_version_idx < len(source.file_versions) - 1,
        }

    async def apply_action(self, source_id: str, df: pd.DataFrame):
        source = await self._get_source_or_raise(source_id)

        if source.current_version_idx < len(source.file_versions) - 1:
            source.file_versions = source.file_versions[: source.current_version_idx + 1]

        current_blob = self._get_active_file_path(source)
        new_blob = self._build_versioned_path(current_blob)

        # Write directly to GCP
        self._write_dataframe(df, new_blob)

        source.file_versions.append(new_blob)
        source.file_path = new_blob
        source.current_version_idx = len(source.file_versions) - 1
        source.row_count = len(df)
        source.column_names = df.columns.tolist()

        await source.save()
        return source

    async def undo(self, source_id: str):
        source = await self._get_source_or_raise(source_id)
        if source.current_version_idx > 0:
            source.current_version_idx -= 1
            source.file_path = self._get_active_file_path(source)
            await source.save()
        return source

    async def redo(self, source_id: str):
        source = await self._get_source_or_raise(source_id)
        if source.current_version_idx < len(source.file_versions) - 1:
            source.current_version_idx += 1
            source.file_path = self._get_active_file_path(source)
            await source.save()
        return source
    
    async def get_uploaded_data(self, source_id: str, user_id: str):
        source = await DataSourceDocument.get(source_id)
        if not source or str(source.user_id) != str(user_id):
            return None

        active_blob = self._get_active_file_path(source)
        try:
            return self._read_dataframe(active_blob, source)
        except Exception as e:
            logger.error(f"Failed to fetch data from GCP: {e}")
            return None
    
    def apply_operation(self, df: pd.DataFrame, operation: str, configs: Dict[str, Any]) -> pd.DataFrame:
        dispatch = {
            "remove-duplicates": self._op_remove_duplicates,
            "trim-whitespace": self._op_trim_whitespace,
            "add-column": self._op_add_column,
            "percentage-change": self._op_percentage_change,
            "fill-missing": self._op_fill_missing,
            "aggregate": self._op_aggregate,
            "normalize-text": self._op_normalize_text,
        }

        handler = dispatch.get(operation)
        if not handler:
            return df

        return handler(df, configs.get(operation, {}))
    
    async def get_history_status(self, source_id: str):
        source = await self._get_source_or_raise(source_id)

        return {
            "can_undo": source.current_version_idx > 0,
            "can_redo": source.current_version_idx < len(source.file_versions) - 1,
            "current_version_idx": source.current_version_idx,
            "total_versions": len(source.file_versions),
        }

    async def reset_to_original(self, source_id: str):
        source = await self._get_source_or_raise(source_id)

        if source.file_versions:
            source.current_version_idx = 0
            source.file_path = source.file_versions[0]
            
            # Fetch from GCP to count rows
            try:
                df = self._read_dataframe(source.file_path, source)
                source.row_count = len(df)
            except Exception as e:
                logger.error(f"Could not reset to original: {e}")
                
            await source.save()

        return source