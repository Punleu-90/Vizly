@echo off
REM Vizly Backend Startup Script for Windows

echo 🚀 Starting Vizly Analytics Backend...

REM Check if virtual environment exists
if not exist "venv" (
    echo 📦 Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo 🔧 Activating virtual environment...
call venv\Scripts\activate.bat

REM Check if requirements are installed
if not exist "venv\.requirements_installed" (
    echo 📥 Installing dependencies...
    pip install -r requirements.txt
    type nul > venv\.requirements_installed
)

REM Check if .env exists
if not exist ".env" (
    echo ⚠️  .env file not found! Copying from .env.example...
    copy .env.example .env
    echo ⚡ Please edit .env and add your OPENAI_API_KEY
)

REM Run the server
echo ✅ Starting FastAPI server...
echo 📚 API Docs will be available at: http://localhost:8000/api/docs
echo.
python main.py
