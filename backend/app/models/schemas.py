"""
Pydantic models for request/response validation
"""
from pydantic import BaseModel, Field, EmailStr, BeforeValidator, ConfigDict
from typing import Annotated, Optional, List, Dict, Any
from datetime import datetime
from enum import Enum
from pydantic import BaseModel, EmailStr, field_validator
# Helper to convert MongoDB ObjectId to string
# This is the "secret sauce" for moving from Mock to MongoDB
PyObjectId = Annotated[str, BeforeValidator(lambda v: str(v))]

# Global config for all Response models
# Using a shared config dict to keep code DRY
db_model_config = ConfigDict(
    populate_by_name=True,
    from_attributes=True
)

# ============== Auth Models ==============

class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8)

class UserSignUp(BaseModel):
    email: EmailStr
    name: str = Field(..., min_length=2)
    password: str = Field(..., min_length=8, max_length=72)

class UserResponse(BaseModel):
    id: PyObjectId = Field(alias="_id") 
    email: str
    name: str
    username: Optional[str] = None
    created_at: datetime
    is_verified: bool
    model_config = db_model_config

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse

class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    username: Optional[str] = None
    bio: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    language: Optional[str] = None
    timezone: Optional[str] = None
    date_format: Optional[str] = None

class UserPasswordUpdate(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)

class UserProfileResponse(BaseModel):
    # 1. Use your custom MongoDB ID helper
    id: PyObjectId = Field(alias="_id") 
    email: EmailStr
    username: Optional[str] = None
    
    # 2. Add '= None' to make these truly optional
    full_name: Optional[str] = None
    bio: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    
    # 3. Add default fallbacks so old DB records don't crash the server
    language: str = "en"
    timezone: str = "UTC+7" 
    date_format: str = "MM/DD/YYYY"
    plan: str = "normal"
    two_factor_enabled: bool = False
    
    # 4. Attach your global DB config so it knows how to read MongoDB objects
    model_config = db_model_config

# ============== Workspace Models ==============

class WorkspaceCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None
    color: Optional[str] = "#3B82F6"

class WorkspaceUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    color: Optional[str] = None
    is_favorite: Optional[bool] = None

class WorkspaceResponse(BaseModel):
    id: PyObjectId = Field(alias="_id")
    user_id: PyObjectId # Link to the owner
    name: str
    description: Optional[str]
    color: str
    is_favorite: bool = False
    reports_count: int = 0
    data_sources_count: int = 0
    last_modified: datetime
    created_at: datetime
    items: List[dict] = []
    model_config = db_model_config

# ============== Chart Models ==============

class ChartType(str, Enum):
    LINE = "line"
    BAR = "bar"
    PIE = "pie"
    AREA = "area"
    SCATTER = "scatter"

class ChartCreate(BaseModel):
    workspace_id: str
    name: str
    chart_type: ChartType
    data: List[Dict[str, Any]]
    config: Optional[Dict[str, Any]] = {}

class ChartUpdate(BaseModel):
    name: Optional[str] = None
    chart_type: Optional[ChartType] = None
    data: Optional[List[Dict[str, Any]]] = None
    config: Optional[Dict[str, Any]] = None

class ChartResponse(BaseModel):
    id: PyObjectId = Field(alias="_id")
    workspace_id: PyObjectId
    name: str
    chart_type: ChartType
    data: List[Dict[str, Any]]
    config: Dict[str, Any]
    created_at: datetime
    updated_at: datetime
    model_config = db_model_config

# ============== AI Insights Models ==============

class InsightRequest(BaseModel):
    chart_id: str
    chart_type: ChartType
    data: List[Dict[str, Any]]
    user_context: Optional[str] = None
    force_refresh: bool = False

class InsightResponse(BaseModel):
    chart_id: PyObjectId
    insights: List[str]
    key_findings: Dict[str, Any]
    recommendations: List[str]
    statistics: Dict[str, Any]
    generated_at: datetime
    model_config = db_model_config

class ChatMessage(BaseModel):
    role: str = Field(..., pattern="^(user|assistant|system)$")
    content: str

class ChatRequest(BaseModel):
    chart_id: str
    message: str
    conversation_history: Optional[List[ChatMessage]] = []

class ChatResponse(BaseModel):
    message: str
    chart_context: Optional[Dict[str, Any]] = None
    timestamp: datetime

# ============== Data Processing Models ==============

class DataSource(str, Enum):
    CSV = "csv"
    EXCEL = "excel"
    JSON = "json"

class DataUploadResponse(BaseModel):
    file_id: PyObjectId
    filename: str
    size: int
    rows: int
    columns: List[str]
    preview: List[Dict[str, Any]]
    data_types: Dict[str, str]
    model_config = db_model_config

class DataProcessRequest(BaseModel):
    # Matches the 'selectedOperations' array from React
    operations: List[str] 
    # Matches the 'operationConfigs' Record<string, any> from React
    configs: Dict[str, Dict[str, Any]] 
    

class DataProcessResponse(BaseModel):
    message: str
    row_count: int
    columns: List[str]
    # Optionally return the first few rows for the UI to update
    preview: List[Dict[str, Any]] 
    model_config = db_model_config

class OperationConfig(BaseModel):
    columns: List[str] = []
    newColumnName: Optional[str] = None
    calculationType: Optional[str] = None
    customFormula: Optional[str] = None
    aggregationType: Optional[str] = None
    groupByColumn: Optional[str] = None
    baseColumn: Optional[str] = None
    compareColumn: Optional[str] = None

class ProcessRequest(BaseModel):
    operations: List[str]
    configs: Dict[str, Any]
    
# ============== Common Models ==============

class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None
    code: Optional[str] = None

class SuccessResponse(BaseModel):
    message: str
    data: Optional[Any] = None