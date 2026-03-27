# Vizly Analytics - FastAPI Backend

AI-powered analytics dashboard backend built with FastAPI, Python, and modern best practices.

## 🚀 Features

- ✅ **Authentication** - JWT-based auth with access/refresh tokens
- ✅ **Workspace Management** - CRUD operations for workspaces
- ✅ **Chart Management** - Create and manage charts
- ✅ **AI Insights** - OpenAI-powered chart analysis
- ✅ **Real-time Chat** - WebSocket chat with AI about charts
- ✅ **Data Processing** - Upload and process CSV, Excel, JSON files
- ✅ **Type Safety** - Pydantic models for validation
- ✅ **Auto Docs** - Swagger UI at `/api/docs`

## 📁 Project Structure

```
backend/
├── app/
│   ├── api/              # API endpoints
│   │   ├── auth.py       # Authentication
│   │   ├── workspaces.py # Workspace CRUD
│   │   ├── charts.py     # Chart management
│   │   ├── insights.py   # AI insights & chat
│   │   └── data.py       # Data upload & processing
│   ├── core/             # Core configuration
│   │   ├── config.py     # Settings
│   │   └── security.py   # Auth utilities
│   ├── models/           # Data models
│   │   └── schemas.py    # Pydantic schemas
│   └── services/         # Business logic
│       ├── ai_service.py # AI/OpenAI integration
│       └── data_service.py # Data processing
├── main.py               # FastAPI app entry
├── requirements.txt      # Python dependencies
├── .env.example          # Environment variables template
└── README.md
```

## 🛠️ Setup

### Prerequisites

- Python 3.11+
- pip or poetry

### Installation

```bash
# Navigate to backend directory
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# On macOS/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Activate environment mini-conda
conda activate vizly_env

# Install dependencies
pip install -r requirements.txt

# Copy environment variables
cp .env.example .env

# Edit .env and add your API keys
# Especially: OPENAI_API_KEY, SECRET_KEY
```

### Running the Server

```bash
# Development mode (auto-reload)
python main.py

# Or using uvicorn directly
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at:
- **API**: http://localhost:8000
- **Swagger Docs**: http://localhost:8000/api/docs
- **ReDoc**: http://localhost:8000/api/redoc

## 🔑 Environment Variables

Key environment variables (see `.env.example`):

```bash
# Required
OPENAI_API_KEY=sk-your-key-here
SECRET_KEY=your-secret-key

# Optional
DATABASE_URL=postgresql://...
REDIS_URL=redis://localhost:6379
```

## 📚 API Endpoints

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/login` - Login and get tokens
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### Workspaces
- `GET /api/workspaces` - List all workspaces
- `POST /api/workspaces` - Create workspace
- `GET /api/workspaces/{id}` - Get workspace
- `PATCH /api/workspaces/{id}` - Update workspace
- `DELETE /api/workspaces/{id}` - Delete workspace

### Charts
- `GET /api/charts/workspace/{workspace_id}` - List charts
- `POST /api/charts` - Create chart
- `GET /api/charts/{id}` - Get chart
- `PATCH /api/charts/{id}` - Update chart
- `DELETE /api/charts/{id}` - Delete chart

### AI Insights
- `POST /api/insights/generate` - Generate chart insights
- `POST /api/insights/chat` - Chat with AI about chart
- `WS /api/insights/ws/chat/{chart_id}` - WebSocket chat
- `GET /api/insights/history/{chart_id}` - Get insight history

### Data Processing
- `POST /api/data/upload` - Upload data file
- `POST /api/data/process` - Process data with transformations
- `GET /api/data/file/{file_id}` - Get file data
- `DELETE /api/data/file/{file_id}` - Delete file

## 🤖 AI Integration

### OpenAI Configuration

The backend uses OpenAI's GPT-4 for:
1. **Chart Insights** - Automatic analysis of chart data
2. **Chat Interface** - Conversational analytics
3. **Recommendations** - Actionable suggestions

Example insight generation:
```python
POST /api/insights/generate
{
  "chart_id": "chart-123",
  "chart_type": "line",
  "data": [
    {"month": "Jan", "revenue": 5000},
    {"month": "Feb", "revenue": 7500}
  ]
}
```

Response:
```json
{
  "insights": [
    "Revenue shows 50% growth from Jan to Feb",
    "Upward trend indicates positive momentum"
  ],
  "key_findings": {...},
  "recommendations": [
    "Monitor trend in next quarter",
    "Set up alerts for anomalies"
  ],
  "statistics": {...}
}
```

### WebSocket Chat

Real-time chat with streaming responses:

```javascript
const ws = new WebSocket('ws://localhost:8000/api/insights/ws/chat/chart-123');

ws.send(JSON.stringify({
  message: "What's the trend in this data?"
}));

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === 'chunk') {
    // Stream chunk to UI
  }
};
```

## 🗄️ Database (Optional)

The current implementation uses in-memory storage. For production:

1. **Setup PostgreSQL**:
```bash
# Uncomment SQLAlchemy in requirements.txt
pip install sqlalchemy psycopg2-binary alembic
```

2. **Configure DATABASE_URL** in `.env`

3. **Create models** in `app/models/database.py`

4. **Run migrations**:
```bash
alembic init alembic
alembic revision --autogenerate -m "Initial"
alembic upgrade head
```

## 🧪 Testing

```bash
# Run tests
pytest

# With coverage
pytest --cov=app
```

## 📦 Deployment

### Using Docker

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Cloud Platforms

- **Railway**: Connect repo, auto-deploy
- **Render**: Web service from repo
- **AWS Lambda**: Use Mangum adapter
- **Google Cloud Run**: Container deployment

## 🔐 Security Checklist

Before production:

- [ ] Change `SECRET_KEY` to random string
- [ ] Enable HTTPS only
- [ ] Set up rate limiting
- [ ] Add request validation
- [ ] Implement proper CORS
- [ ] Use environment variables
- [ ] Set up database backups
- [ ] Enable logging and monitoring
- [ ] Implement proper error handling
- [ ] Add input sanitization

## 🤝 Frontend Integration

Update frontend to connect to backend:

```typescript
// frontend/src/config/api.ts
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add auth token to requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

## 📖 Documentation

- **Swagger UI**: http://localhost:8000/api/docs
- **ReDoc**: http://localhost:8000/api/redoc
- **OpenAPI JSON**: http://localhost:8000/openapi.json

## 🐛 Troubleshooting

### Import Errors
```bash
# Make sure you're in the backend directory
cd backend
# Activate virtual environment
source venv/bin/activate
```

### OpenAI API Errors
- Check your API key in `.env`
- Verify you have credits in your OpenAI account
- Check rate limits

### CORS Errors
- Add your frontend URL to `CORS_ORIGINS` in `.env`

## 📝 License

Proprietary and confidential.

---

**Built with ❤️ using FastAPI and Python**
gcloud run deploy vizly-backend --source . --region asia-southeast1 --allow-unauthenticated  