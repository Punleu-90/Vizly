from beanie import PydanticObjectId
from fastapi import APIRouter, HTTPException, status, Depends
from typing import List
from datetime import datetime

from app.models.schemas import ChartCreate, ChartUpdate, ChartResponse
from app.models.documents import UserDocument, ChartDocument, WorkspaceDocument
from app.core.security import get_current_user

router = APIRouter()

@router.get("/workspace/{workspace_id}", response_model=List[ChartResponse])
async def list_charts(
    workspace_id: str,
    current_user: UserDocument = Depends(get_current_user)
):
    """Get all charts for a workspace"""
    try:
        obj_id = PydanticObjectId(workspace_id)
        workspace = await WorkspaceDocument.get(obj_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid workspace ID format")

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    if str(workspace.user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Unauthorized")

    charts = await ChartDocument.find(
        ChartDocument.workspace_id == str(workspace.id)
    ).to_list()

    return charts


@router.post("/", response_model=ChartResponse, status_code=status.HTTP_201_CREATED)
async def create_chart(
    chart_in: ChartCreate,
    current_user: UserDocument = Depends(get_current_user)
):
    """Create a new chart in MongoDB"""

    try:
        obj_id = PydanticObjectId(chart_in.workspace_id)
        workspace = await WorkspaceDocument.get(obj_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid workspace ID format")

    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")

    if str(workspace.user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Unauthorized")

    new_chart = ChartDocument(
        workspace_id=str(workspace.id),
        user_id=str(current_user.id),
        name=chart_in.name,
        chart_type=chart_in.chart_type,
        data=chart_in.data,
        config=chart_in.config or {},
    )
    await new_chart.insert()

    await workspace.set({
        WorkspaceDocument.reports_count: (workspace.reports_count or 0) + 1
    })

    return new_chart


@router.get("/{chart_id}", response_model=ChartResponse)
async def get_chart(
    chart_id: str,
    current_user: UserDocument = Depends(get_current_user)
):
    """Get a specific chart"""
    chart = await ChartDocument.get(chart_id)
    
    if not chart or chart.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Chart not found")
        
    return chart


@router.patch("/{chart_id}", response_model=ChartResponse)
async def update_chart(
    chart_id: str,
    update_data: ChartUpdate,
    current_user: UserDocument = Depends(get_current_user)
):
    """Update a chart"""
    chart = await ChartDocument.get(chart_id)
    
    if not chart or chart.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Chart not found")
    
    update_dict = update_data.model_dump(exclude_unset=True)
    update_dict["updated_at"] = datetime.utcnow()
    for key, value in update_dict.items():
        setattr(chart, key, value)

    chart.ai_insight = None
    await chart.set(update_dict)
    return chart


@router.delete("/{chart_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_chart(
    chart_id: str,
    current_user: UserDocument = Depends(get_current_user)
):
    """Delete a chart"""
    chart = await ChartDocument.get(chart_id)
    
    if not chart or chart.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Chart not found")
    
    # Decrement workspace count
    workspace = await WorkspaceDocument.get(chart.workspace_id)
    if workspace:
        await workspace.set({WorkspaceDocument.reports_count: max(0, workspace.reports_count - 1)})

    await chart.delete()
    return None