"""
Data processing and upload endpoints (Google Cloud Storage Version)
"""
import io
import json
import os
import uuid
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.core.security import get_current_user
from app.models.documents import DataSourceDocument, UserDocument
from app.models.schemas import DataProcessRequest, DataProcessResponse
from app.services.data_service import DataService
from app.utils.serializers import sanitize_data

router = APIRouter()
data_service = DataService()

def _log_and_raise_500(exc: Exception) -> None:
    import traceback
    traceback.print_exc()
    raise HTTPException(status_code=500, detail=str(exc))

def _parse_selected_sheet(sheets: Optional[str]) -> Any:
    target_sheet: Any = 0
    if not sheets:
        return target_sheet
    try:
        selected_sheets_list = json.loads(sheets)
        if selected_sheets_list:
            target_sheet = selected_sheets_list[0].get("name", 0)
    except Exception:
        target_sheet = 0
    return target_sheet

def _read_uploaded_dataframe(
    contents: bytes,
    original_filename: str,
    sheets: Optional[str] = None,
) -> pd.DataFrame:
    file_ext = os.path.splitext(original_filename)[1].lower()

    if file_ext in [".xlsx", ".xls"]:
        target_sheet = _parse_selected_sheet(sheets)
        return pd.read_excel(io.BytesIO(contents), sheet_name=target_sheet)

    if file_ext == ".csv":
        return pd.read_csv(
            io.BytesIO(contents),
            engine="python",
            encoding="cp1252",
            on_bad_lines="skip",
        )

    if file_ext == ".json":
        try:
            return pd.read_json(io.BytesIO(contents))
        except Exception:
            data = json.loads(contents)
            if isinstance(data, dict):
                return pd.DataFrame([data])
            return pd.DataFrame(data)

    raise HTTPException(status_code=400, detail="Unsupported file format")

def _get_current_file_path(source: DataSourceDocument) -> str:
    if not source.file_versions:
        return source.file_path
    idx = source.current_version_idx
    if idx < 0 or idx >= len(source.file_versions):
        return source.file_versions[-1]
    return source.file_versions[idx]

def _safe_remove_cloud_blob(blob_name: Optional[str]) -> None:
    """Deletes a file directly from Google Cloud Storage."""
    if blob_name and data_service.bucket:
        blob = data_service.bucket.blob(blob_name)
        if blob.exists():
            try:
                blob.delete()
            except Exception as e:
                print(f"Failed to delete blob {blob_name}: {e}")

async def _get_owned_source_or_404(source_id: str, current_user: UserDocument) -> DataSourceDocument:
    try:
        obj_id = PydanticObjectId(source_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid ID format")

    source = await DataSourceDocument.get(obj_id)
    if not source:
        raise HTTPException(status_code=404, detail="Source not found")

    if str(source.user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied")

    return source

class ProcessPayload(BaseModel):
    operations: List[str]
    configs: Dict[str, Any]

class ChartAggregationPayload(BaseModel):
    xAxis: str
    yAxis: List[str]
    aggMethod: str = "sum"  # Can be: sum, mean, max, min, count

@router.post("/upload")
async def upload_data(
    file: UploadFile = File(...),
    fileType: str = Form(...),
    title: str = Form(...),
    workspace_id: str = Form(...),
    current_user=Depends(get_current_user),
    sheets: str = Form(None),
):
    try:
        contents = await file.read()
        df = _read_uploaded_dataframe(contents, file.filename, sheets)

        # 1. Generate unique blob name
        unique_filename = f"{uuid.uuid4()}.csv"
        
        # 2. Write directly to Google Cloud Storage (No local saving!)
        data_service._write_dataframe(df, unique_filename)

        result = await data_service.store_uploaded_data(
            df=df,
            user_id=str(current_user.id),
            file_path=unique_filename,
            filename=f"{title}",
            workspace_id=workspace_id,
            title=title,
            file_type="text/csv",
        )

        summary = data_service.get_data_summary(df)
        return {**result.model_dump(), "summary": summary}

    except HTTPException:
        raise
    except Exception as e:
        _log_and_raise_500(e)


@router.post("/process", response_model=DataProcessResponse)
async def process_data(
    request: DataProcessRequest,
    current_user: UserDocument = Depends(get_current_user),
):
    """Process uploaded data with transformations"""
    try:
        source = await DataSourceDocument.get(PydanticObjectId(request.file_id))
        if not source:
            raise HTTPException(status_code=404, detail="Data source not found")

        df = await data_service.get_uploaded_data(str(source.id), str(current_user.id))
        if df is None:
            raise HTTPException(status_code=404, detail="File could not be read from cloud")

        for operation in request.operations:
            df = data_service.apply_operation(df, operation, request.configs)

        df = df.replace({np.nan: None, np.inf: None, -np.inf: None})

        return DataProcessResponse(
            file_id=request.file_id,
            processed_data=df.to_dict("records"),
            summary={
                "rows": len(df),
                "columns": df.columns.tolist(),
                "operations_applied": len(request.operations),
                "sheet_used": getattr(source, "selected_sheet", "default"),
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        _log_and_raise_500(e)


@router.get("/file/{file_id}")
async def get_file_data(
    file_id: str,
    current_user: UserDocument = Depends(get_current_user),
):
    """Get data for a specific uploaded file"""
    df = await data_service.get_uploaded_data(file_id, str(current_user.id))
    if df is None:
        raise HTTPException(status_code=404, detail="File not found in cloud")

    return {
        "file_id": file_id,
        "data": df.to_dict("records"),
        "columns": df.columns.tolist(),
        "rows": len(df),
    }


@router.get("/preview/{source_id}")
async def get_preview(
    source_id: str,
    page: int = 1,
    page_size: int = 100,
    current_user=Depends(get_current_user),
    search: Optional[str] = None,
    sort_by: Optional[str] = None,
    sort_order: str = "asc",
    column_filters: Optional[str] = None,
):
    try:
        source = await _get_owned_source_or_404(source_id, current_user)
        active_blob = _get_current_file_path(source)

        try:
            # Download from Google Cloud into Pandas
            df = data_service._read_dataframe(active_blob, source)
        except Exception:
            raise HTTPException(status_code=500, detail="Failed to read the dataset from cloud")

        if column_filters:
            try:
                filters_dict = json.loads(column_filters)
                for col, selected_values in filters_dict.items():
                    if col in df.columns and selected_values:
                        df = df[df[col].astype(str).isin(list(map(str, selected_values)))]
            except Exception as e:
                print(f"Filter error: {e}")

        if search and search.strip():
            search_query = search.strip()
            mask = df.astype(str).apply(
                lambda x: x.str.contains(search_query, case=False, na=False)
            ).any(axis=1)
            df = df[mask]

        if sort_by and sort_by in df.columns:
            df = df.sort_values(
                by=sort_by,
                ascending=(sort_order.lower() == "asc"),
            )

        total_rows = len(df)
        total_pages = (total_rows + page_size - 1) // page_size if total_rows > 0 else 1
        start = (page - 1) * page_size
        sliced_df = df.iloc[start : start + page_size].copy()
        sliced_df = sliced_df.replace({np.nan: None, np.inf: None, -np.inf: None})

        return {
            "columns": sliced_df.columns.tolist(),
            "data": sliced_df.to_dict(orient="records"),
            "metadata": {
                "total_rows": total_rows,
                "page": page,
                "page_size": page_size,
                "total_pages": total_pages,
                "search_applied": bool(search),
                "sort_applied": sort_by,
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        _log_and_raise_500(e)


@router.post("/process/{source_id}")
async def process_dataset(
    source_id: str,
    payload: ProcessPayload,
    current_user: UserDocument = Depends(get_current_user),
):
    try:
        source = await _get_owned_source_or_404(source_id, current_user)
        result = await data_service.process_data(
            source_id=str(source.id),
            operations=payload.operations,
            configs=payload.configs,
        )
        return sanitize_data(result)
    except HTTPException:
        raise
    except Exception as e:
        _log_and_raise_500(e)


@router.get("/unique-values/{source_id}/{column_name}")
async def get_unique_values(
    source_id: str,
    column_name: str,
    current_user: UserDocument = Depends(get_current_user),
):
    try:
        source = await _get_owned_source_or_404(source_id, current_user)
        current_file = _get_current_file_path(source)

        try:
            # Read directly from GCS
            df = data_service._read_dataframe(current_file, source)
        except Exception:
            raise HTTPException(status_code=404, detail="Dataset missing on cloud server")

        if column_name not in df.columns:
             raise HTTPException(status_code=400, detail=f"Column '{column_name}' not found")

        unique_vals = sorted(df[column_name].dropna().unique().tolist())
        return {"values": unique_vals}

    except HTTPException:
        raise
    except Exception as e:
        _log_and_raise_500(e)


@router.post("/sources/{source_id}/finalize")
async def finalize_data_session(
    source_id: str,
    mode: str,
    new_name: str = None,
    current_user: UserDocument = Depends(get_current_user),
):
    source = await _get_owned_source_or_404(source_id, current_user)
    current_blob = _get_current_file_path(source)

    if mode == "save_as_new":
        file_ext = os.path.splitext(current_blob)[1]
        new_blob_name = f"{uuid.uuid4()}{file_ext}"

        # Physically copy the file INSIDE Google Cloud Storage
        try:
            source_blob_obj = data_service.bucket.blob(current_blob)
            data_service.bucket.copy_blob(source_blob_obj, data_service.bucket, new_blob_name)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Cloud file copy failed: {str(e)}")

        new_doc = DataSourceDocument(
            user_id=source.user_id,
            workspace_id=source.workspace_id,
            filename=new_name or f"Copy of {source.filename}",
            file_path=new_blob_name,
            file_versions=[new_blob_name],
            current_version_idx=0,
            column_names=source.column_names,
            row_count=source.row_count,
            file_type=source.file_type,
            selected_sheet=source.selected_sheet,
        )
        await new_doc.insert()

        return {
            "status": "created",
            "new_id": str(new_doc.id),
            "workspace_id": str(new_doc.workspace_id),
            "message": "New independent dataset created.",
        }

    # Overwrite Mode
    source.file_path = current_blob

    # Cleanup old versions from Google Cloud Storage
    for i, blob_name in enumerate(source.file_versions):
        if i != source.current_version_idx:
            _safe_remove_cloud_blob(blob_name)

    source.file_versions = [current_blob]
    source.current_version_idx = 0
    await source.save()

    return {"status": "overwritten"}


@router.delete("/{source_id}")
async def delete_dataset(
    source_id: str,
    current_user: UserDocument = Depends(get_current_user),
):
    source = await _get_owned_source_or_404(source_id, current_user)

    # Delete all physical blobs from the cloud bucket
    files_to_clean = set(source.file_versions + [source.file_path])
    for blob_name in files_to_clean:
        _safe_remove_cloud_blob(blob_name)

    await source.delete()
    return {"message": "Success"}

@router.post("/sources/{source_id}/export/{format}")
async def export_data(
    source_id: str,
    format: str,
    payload: Dict[str, Any],
    current_user: UserDocument = Depends(get_current_user),
):
    try:
        source = await _get_owned_source_or_404(source_id, current_user)
        current_blob = _get_current_file_path(source)
        
        # Read the file from the cloud
        df = data_service._read_dataframe(current_blob, source)

        operations = payload.get("operations", [])
        configs = payload.get("configs", {})

        for op in operations:
            df = data_service.apply_operation(df, op, configs)

        output = io.BytesIO()
        filename = f"exported_data.{format}"

        if format == "csv":
            df.to_csv(output, index=False)
            media_type = "text/csv"
        elif format == "json":
            df.to_json(output, orient="records")
            media_type = "application/json"
        elif format == "xlsx":
            df.to_excel(output, index=False, engine="openpyxl")
            media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        else:
            raise HTTPException(status_code=400, detail="Unsupported format")

        output.seek(0)

        return StreamingResponse(
            output,
            media_type=media_type,
            headers={"Content-Disposition": f"attachment; filename={filename}"},
        )

    except HTTPException:
        raise
    except Exception as e:
        _log_and_raise_500(e)

@router.post("/aggregate/{source_id}")
async def get_chart_aggregation(
    source_id: str,
    payload: ChartAggregationPayload,
    current_user: UserDocument = Depends(get_current_user),
):
    """
    Read-only endpoint to instantly aggregate data for frontend charts 
    without saving a new file version to Google Cloud.
    """
    try:
        source = await _get_owned_source_or_404(source_id, current_user)
        active_blob = _get_current_file_path(source)
        
        # 1. Fetch current data from GCP into Pandas
        df = data_service._read_dataframe(active_blob, source)

        # 2. Validate the X-Axis column exists
        if payload.xAxis not in df.columns:
            raise HTTPException(status_code=400, detail=f"X-Axis column '{payload.xAxis}' not found")

        # 3. Filter to only valid Y-Axis columns
        valid_y_cols = [c for c in payload.yAxis if c in df.columns]
        if not valid_y_cols:
            raise HTTPException(status_code=400, detail="No valid Y-Axis columns found")

        # Force Y-Axis columns to be numeric (ignores text/garbage values)
        for col in valid_y_cols:
            df[col] = pd.to_numeric(df[col], errors="coerce")

        # 4. Perform the Pandas Aggregation!
        grouped = df.groupby(payload.xAxis)[valid_y_cols]

        if payload.aggMethod == "mean":
            result_df = grouped.mean()
        elif payload.aggMethod == "max":
            result_df = grouped.max()
        elif payload.aggMethod == "min":
            result_df = grouped.min()
        elif payload.aggMethod == "count":
            result_df = grouped.count()
        else: # Default to sum
            result_df = grouped.sum()

        # 5. Clean up for JSON Serialization
        result_df = result_df.reset_index()
        result_df = result_df.replace({np.nan: None, np.inf: None, -np.inf: None})

        return {"data": result_df.to_dict(orient="records")}

    except HTTPException:
        raise
    except Exception as e:
        _log_and_raise_500(e)

# ... (The rest of your history, undo, redo, reset, and update endpoints remain exactly the same as they only talk to MongoDB) ...

@router.get("/sources/{source_id}/history")
async def get_dataset_history(
    source_id: str,
    current_user: UserDocument = Depends(get_current_user),
):
    source = await _get_owned_source_or_404(source_id, current_user)
    return await data_service.get_history_status(str(source.id))

@router.post("/sources/{source_id}/undo")
async def undo_dataset(
    source_id: str,
    current_user: UserDocument = Depends(get_current_user),
):
    source = await _get_owned_source_or_404(source_id, current_user)
    updated = await data_service.undo(str(source.id))
    return {
        "status": "success",
        "can_undo": updated.current_version_idx > 0,
        "can_redo": updated.current_version_idx < len(updated.file_versions) - 1,
        "current_version_idx": updated.current_version_idx,
    }

@router.post("/sources/{source_id}/redo")
async def redo_dataset(
    source_id: str,
    current_user: UserDocument = Depends(get_current_user),
):
    source = await _get_owned_source_or_404(source_id, current_user)
    updated = await data_service.redo(str(source.id))
    return {
        "status": "success",
        "can_undo": updated.current_version_idx > 0,
        "can_redo": updated.current_version_idx < len(updated.file_versions) - 1,
        "current_version_idx": updated.current_version_idx,
    }

@router.post("/sources/{source_id}/reset")
async def reset_dataset(
    source_id: str,
    current_user: UserDocument = Depends(get_current_user),
):
    source = await _get_owned_source_or_404(source_id, current_user)
    updated = await data_service.reset_to_original(str(source.id))
    return {
        "status": "success",
        "can_undo": updated.current_version_idx > 0,
        "can_redo": updated.current_version_idx < len(updated.file_versions) - 1,
        "current_version_idx": updated.current_version_idx,
    }

from typing import Optional
from pydantic import BaseModel

class DataSourceUpdatePayload(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

@router.patch("/{source_id}")
async def update_dataset(
    source_id: str,
    payload: DataSourceUpdatePayload,
    current_user: UserDocument = Depends(get_current_user),
):
    source = await _get_owned_source_or_404(source_id, current_user)
    update_data = {}

    if payload.name is not None:
        update_data["title"] = payload.name.strip()
    if payload.description is not None:
        update_data["description"] = payload.description.strip()
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields provided for update")

    await source.set(update_data)
    await source.save()

    return {
        "id": str(source.id),
        "name": update_data.get("title", source.title or os.path.splitext(source.filename)[0]),
        "description": update_data.get("description", source.description),
        "message": "Dataset updated successfully",
    }