import os
from dotenv import load_dotenv

# 1. LOAD ENV VARS IMMEDIATELY (Must be before app imports!)
load_dotenv()

import bcrypt
from unittest.mock import MagicMock
from fastapi.openapi.docs import get_redoc_html
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from starlette.middleware.sessions import SessionMiddleware

# 2. Routers and Core imports (Now they will have access to the .env variables)
from app.api import auth, workspaces, charts, insights, data, dashboards, insights, users
from app.core.config import settings
from app.core.database import init_db

# Fix passlib/bcrypt compatibility
if not hasattr(bcrypt, "__about__"):
    bcrypt.__about__ = MagicMock()
    bcrypt.__about__.__version__ = bcrypt.__version__

logging.getLogger("passlib").setLevel(logging.ERROR)

# 3. Define Lifespan
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("🚀 Vizly Backend Starting...")
    try:
        await init_db()
        print("🚀 Connected to MongoDB via Beanie!")
    except Exception as e:
        print(f"❌ Database connection failed: {e}")
    yield
    print("👋 Vizly Backend Shutting Down...")

# 4. Initialize FastAPI ONCE with all settings
app = FastAPI(
    title="Vizly Analytics API",
    description="AI-powered analytics dashboard backend",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url=None,
)

# 5. ADD MIDDLEWARES (Order matters!)
# SessionMiddleware must be here for Authlib to work
app.add_middleware(SessionMiddleware, secret_key=settings.SECRET_KEY)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", 
        "http://localhost:3000",
        # You can add your future Vercel/Netlify frontend URL here later!
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 6. Include Routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(workspaces.router, prefix="/api/workspaces", tags=["Workspaces"])
app.include_router(charts.router, prefix="/api/charts", tags=["Charts"])
app.include_router(insights.router, prefix="/api/insights", tags=["AI Insights"])
app.include_router(data.router, prefix="/api/data", tags=["Data Processing"])
app.include_router(dashboards.router, prefix="/api/dashboards", tags=["Dashboards"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
# 7. Endpoints
@app.get("/")
async def root():
    return {"message": "Vizly Analytics API", "status": "healthy"}

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "environment": settings.ENVIRONMENT}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)