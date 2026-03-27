import os
from fastapi import APIRouter, HTTPException, status, Depends
from typing import List, Any, Dict
from datetime import datetime
from beanie import PydanticObjectId

from app.models.schemas import WorkspaceCreate, WorkspaceUpdate, WorkspaceResponse
from app.models.documents import ChartDocument, DataSourceDocument, UserDocument, WorkspaceDocument
from app.core.security import get_current_user
from app.services.data_service import DataService # <--- We need this to talk to Google Cloud

router = APIRouter()
data_service = DataService() # <--- Initialize the service

@router.get("/", response_model=List[WorkspaceResponse])
async def list_workspaces(current_user: UserDocument = Depends(get_current_user)):
    workspaces = await WorkspaceDocument.find(
        WorkspaceDocument.user_id == str(current_user.id)
    ).to_list()
    return workspaces


@router.get("/{workspace_id}")
async def get_workspace_details(workspace_id: str, current_user = Depends(get_current_user)):
    try:
        obj_id = PydanticObjectId(workspace_id)
        workspace = await WorkspaceDocument.get(obj_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid ID format")

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found in database")

    # Security check: Does this workspace belong to the logged-in user?
    if str(workspace.user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized to access this workspace")

    # Fetch the data sources
    data_sources = await DataSourceDocument.find({"workspace_id": workspace_id}).to_list()
    charts = await ChartDocument.find({"workspace_id": workspace_id}).to_list()

    return {
        "id": str(workspace.id),
        "name": workspace.name,
        "items": [
            *[
                {
                    "id": str(ds.id),
                    "name": ds.title or os.path.splitext(ds.filename)[0],
                    "type": "Dataset",
                    "description": ds.description or f"{ds.row_count} rows",
                    "lastViewed": "Just now",
                } for ds in data_sources
            ],
            *[
                {
                    "id": str(ch.id),
                    "name": ch.name,
                    "type": "Report",
                    "description": ch.config.get("description", "No description available"),
                    "lastViewed": "Just now",
                    "chart_type": ch.chart_type,
                    "config": ch.config,
                    "workspace_id": ch.workspace_id,
                } for ch in charts
            ]
        ]
    }


# --- CREATE WORKSPACE ---
@router.post("/", response_model=WorkspaceResponse, status_code=status.HTTP_201_CREATED)
async def create_workspace(
    workspace: WorkspaceCreate,
    current_user: UserDocument = Depends(get_current_user)
):
    new_workspace = WorkspaceDocument(
        user_id=str(current_user.id),
        name=workspace.name,
        description=workspace.description,
        color=workspace.color or "#3B82F6"
    )
    await new_workspace.insert()
    return new_workspace


# --- UPDATE ---
@router.patch("/{workspace_id}", response_model=WorkspaceResponse)
async def update_workspace(
    workspace_id: str,
    update_data: WorkspaceUpdate,
    current_user: UserDocument = Depends(get_current_user)
):
    workspace = await WorkspaceDocument.get(workspace_id)
    if not workspace or workspace.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Workspace not found")
    
    update_dict = update_data.model_dump(exclude_unset=True)
    update_dict["last_modified"] = datetime.utcnow()
    await workspace.set(update_dict)
    return workspace


# --- DELETE (UPDATED FOR CLOUD CLEANUP) ---
@router.delete("/{workspace_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workspace(workspace_id: str, current_user: UserDocument = Depends(get_current_user)):
    workspace = await WorkspaceDocument.get(workspace_id)
    if not workspace or workspace.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Workspace not found")
    
    # 1. Clean up all Charts associated with this workspace
    charts = await ChartDocument.find({"workspace_id": workspace_id}).to_list()
    for chart in charts:
        await chart.delete()

    # 2. Clean up all Datasets AND their physical Google Cloud Storage files
    data_sources = await DataSourceDocument.find({"workspace_id": workspace_id}).to_list()
    for ds in data_sources:
        # Collect the main file and all version history files
        files_to_clean = set(ds.file_versions + [ds.file_path])
        for blob_name in files_to_clean:
            if blob_name and data_service.bucket:
                blob = data_service.bucket.blob(blob_name)
                if blob.exists():
                    try:
                        blob.delete()
                    except Exception as e:
                        print(f"Failed to delete cloud blob {blob_name}: {e}")
        
        # Delete the dataset record from MongoDB
        await ds.delete()

    # 3. Finally, delete the workspace itself
    await workspace.delete()
    return None