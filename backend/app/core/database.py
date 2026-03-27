from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie
from app.core.config import settings # Use the merged config
from app.models.documents import DataSourceDocument, UserDocument, WorkspaceDocument, ChartDocument, DashboardDocument

async def init_db():
    # SKEPTICAL CHECK: Ensure the URL exists in settings
    if not settings.DATABASE_URL or "xxxx" in settings.DATABASE_URL:
        print("❌ ERROR: DATABASE_URL is missing or contains placeholder 'xxxx'!")
        return

    # Create the client using the .env URL
    client = AsyncIOMotorClient(settings.DATABASE_URL)
    
    try:
        await init_beanie(
            # This looks inside the cluster for your specific DB name
            database=client[settings.DATABASE_NAME], 
            document_models=[
                UserDocument,
                WorkspaceDocument,
                ChartDocument,
                DataSourceDocument,
                DashboardDocument
            ]
        )
        print("🚀 Connected to MongoDB Atlas via Beanie!")
    except Exception as e:
        print(f"❌ Connection failed: {e}")