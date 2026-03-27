from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Annotated

from beanie import Document, Indexed
from pydantic import Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)

class UserDocument(Document):
    email: Annotated[str, Indexed(unique=True)]
    name: str
    hashed_password: Optional[str] = None
    username: Optional[str] = None
    # Profile Information
    full_name: Optional[str] = None
    bio: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    # Preferences
    language: str = "en"
    timezone: str = "UTC+7" 
    date_format: str = "MM/DD/YYYY"
    dark_mode: bool = False
    
    # Security & Billing
    two_factor_enabled: bool = False
    plan: str = "normal" 
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)

    is_verified: bool = False

    # OAuth provider IDs
    google_id: Optional[str] = None
    microsoft_id: Optional[str] = None

    # Linked auth methods
    auth_providers: List[str] = Field(default_factory=lambda: ["local"])

    class Settings:
        name = "users"


class WorkspaceDocument(Document):
    name: str
    description: Optional[str] = None
    color: str = "#3B82F6"
    user_id: str
    is_favorite: bool = False
    reports_count: int = 0
    data_sources_count: int = 0
    last_modified: datetime = Field(default_factory=utc_now)
    created_at: datetime = Field(default_factory=utc_now)

    class Settings:
        name = "workspaces"


class ChartDocument(Document):
    workspace_id: str
    user_id: str
    name: str
    chart_type: str
    type: str = "Report"
    data: List[Dict[str, Any]]
    config: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=utc_now)
    updated_at: datetime = Field(default_factory=utc_now)
    ai_insight: Optional[Dict[str, Any]] = None

    class Settings:
        name = "charts"


class DataSourceDocument(Document):
    workspace_id: str
    user_id: str
    filename: str
    title: Optional[str] = None
    description: Optional[str] = None
    file_path: str
    file_type: str
    type: str = "Dataset"
    row_count: int
    column_names: List[str]
    created_at: datetime = Field(default_factory=utc_now)
    selected_sheet: Optional[Any] = 0
    file_versions: List[str] = Field(default_factory=list)
    current_version_idx: int = 0

    class Settings:
        name = "data_sources"

class DashboardDocument(Document):
    user_id: str
    workspace_id: str
    name: str
    description: Optional[str] = None
    layout: List[Dict[str, Any]] = [] # Stores the list of charts/tables on the canvas
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "dashboards" # MongoDB collection name