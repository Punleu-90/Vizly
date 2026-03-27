# backend/app/api/dashboards.py

from fastapi import APIRouter, Depends, HTTPException, status
from typing import List, Optional, Any, Dict
from beanie import PydanticObjectId
from pydantic import BaseModel

from app.models.documents import DashboardDocument, UserDocument
from app.core.security import get_current_user

router = APIRouter()

class DashboardCreate(BaseModel):
    workspace_id: str
    name: str
    description: Optional[str] = ""
    layout: List[Dict[str, Any]] = []

class DashboardUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    layout: Optional[List[Dict[str, Any]]] = None

@router.post("/", response_model=DashboardDocument)
async def create_dashboard(
    data: DashboardCreate, 
    current_user: UserDocument = Depends(get_current_user)
):
    """Create a new dashboard layout in a workspace"""
    new_dashboard = DashboardDocument(
        user_id=str(current_user.id), 
        workspace_id=data.workspace_id,
        name=data.name,
        description=data.description,
        layout=data.layout
    )
    await new_dashboard.insert()
    return new_dashboard

@router.get("/workspace/{workspace_id}", response_model=List[DashboardDocument])
async def get_dashboards_by_workspace(
    workspace_id: str, 
    current_user: UserDocument = Depends(get_current_user)
):
    """Retrieve all dashboards for a specific workspace"""
    return await DashboardDocument.find(
        # FIX 1: Removed PydanticObjectId, comparing standard string
        DashboardDocument.workspace_id == workspace_id,
        # FIX 2: Converted current_user.id to string
        DashboardDocument.user_id == str(current_user.id)
    ).to_list()

@router.get("/{dashboard_id}", response_model=DashboardDocument)
async def get_dashboard(
    dashboard_id: str, 
    current_user: UserDocument = Depends(get_current_user)
):
    """Get a specific dashboard by ID"""
    dashboard = await DashboardDocument.get(PydanticObjectId(dashboard_id))
    # FIX 3: Convert current_user.id to string for the security check
    if not dashboard or dashboard.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Dashboard not found")
    return dashboard

@router.patch("/{dashboard_id}", response_model=DashboardDocument)
async def update_dashboard(
    dashboard_id: str, 
    data: DashboardUpdate, 
    current_user: UserDocument = Depends(get_current_user)
):
    """Update an existing dashboard's name, description, or layout"""
    dashboard = await DashboardDocument.get(PydanticObjectId(dashboard_id))
    # FIX 4: Convert current_user.id to string for the security check
    if not dashboard or dashboard.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Dashboard not found")
    
    update_dict = data.model_dump(exclude_unset=True)
    if update_dict:
        await dashboard.set(update_dict)
    
    return dashboard

@router.delete("/{dashboard_id}")
async def delete_dashboard(
    dashboard_id: str, 
    current_user: UserDocument = Depends(get_current_user)
):
    """Permanently delete a dashboard"""
    dashboard = await DashboardDocument.get(PydanticObjectId(dashboard_id))
    # FIX 5: Convert current_user.id to string for the security check
    if not dashboard or dashboard.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Dashboard not found")
    
    await dashboard.delete()
    return {"message": "Dashboard deleted successfully"}