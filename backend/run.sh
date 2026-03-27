#!/bin/bash

# Vizly Backend Startup Script

echo "🚀 Starting Vizly Analytics Backend..."

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python -m venv venv
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate

# Check if requirements are installed
if [ ! -f "venv/.requirements_installed" ]; then
    echo "📥 Installing dependencies..."
    pip install -r requirements.txt
    touch venv/.requirements_installed
fi

# Check if .env exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found! Copying from .env.example..."
    cp .env.example .env
    echo "⚡ Please edit .env and add your OPENAI_API_KEY"
fi

# Run the server
echo "✅ Starting FastAPI server..."
echo "📚 API Docs will be available at: http://localhost:8000/api/docs"
echo ""
python main.py
