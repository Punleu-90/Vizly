
from fastapi import APIRouter, HTTPException, status, Depends, WebSocket, WebSocketDisconnect
from datetime import datetime
import json

from app.models.schemas import (
    InsightRequest,
    InsightResponse,
    ChatRequest,
    ChatResponse,
)
from app.models.documents import UserDocument, ChartDocument # Import your documents
from app.services.ai_service import AIService
from app.core.security import get_current_user

router = APIRouter()
ai_service = AIService()


@router.post("/generate", response_model=InsightResponse)
async def generate_insights(
    request: InsightRequest,
    current_user: UserDocument = Depends(get_current_user)
):
    """Generate AI-powered insights with Database Caching"""
    # 1. Security & Existence Check
    chart = await ChartDocument.get(request.chart_id)
    if not chart or chart.user_id != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chart not found or access denied"
        )

    # 2. 🧠 THE CACHE CHECK
    # If we have a saved insight and the user DID NOT click 'Refresh', return the cache.
    if chart.ai_insight and not request.force_refresh:
        print(f"--- Cache Hit for Chart {chart.id} ---")
        return InsightResponse(
            chart_id=request.chart_id,
            insights=chart.ai_insight["insights"],
            key_findings=chart.ai_insight["key_findings"],
            recommendations=chart.ai_insight["recommendations"],
            statistics=chart.ai_insight["statistics"],
            generated_at=datetime.utcnow() # Or store the actual date in the dict
        )

    # 3. 🚀 THE AI CALL (Cache Miss or Force Refresh)
    try:
        print(f"--- Calling AI Service for Chart {chart.id} ---")
        insights = await ai_service.generate_chart_insights(
            chart_type=request.chart_type,
            data=request.data,
            context=request.user_context
        )
        
        # 4. 💾 SAVE TO DATABASE
        # We store the result so next time it's instant.
        chart.ai_insight = insights
        await chart.save()
        
        return InsightResponse(
            chart_id=request.chart_id,
            insights=insights["insights"],
            key_findings=insights["key_findings"],
            recommendations=insights["recommendations"],
            statistics=insights["statistics"],
            generated_at=datetime.utcnow()
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate insights: {str(e)}"
        )

@router.post("/chat", response_model=ChatResponse)
async def chat_with_chart(
    request: ChatRequest,
    current_user: UserDocument = Depends(get_current_user)
):
    """Chat with AI about a specific chart"""
    # Security Check
    chart = await ChartDocument.get(request.chart_id)
    if not chart or chart.user_id != str(current_user.id):
        raise HTTPException(status_code=404, detail="Chart not found")

    try:
        response = await ai_service.chat_with_data(
            chart_id=request.chart_id,
            message=request.message,
            conversation_history=[msg.model_dump() for msg in request.conversation_history]
        )
        
        return ChatResponse(
            message=response["message"],
            chart_context=response.get("chart_context"),
            timestamp=datetime.utcnow()
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.websocket("/ws/chat/{chart_id}")
async def websocket_chat(websocket: WebSocket, chart_id: str):
    """
    WebSocket for real-time chat. 
    NOTE: Security check is harder here because WebSockets don't easily 
    support FastAPI 'Depends(get_current_user)'. 
    """
    await websocket.accept()
    
    # Skeptical Check: Chart existence
    chart = await ChartDocument.get(chart_id)
    if not chart:
        await websocket.send_json({"type": "error", "message": "Chart not found"})
        await websocket.close()
        return

    conversation_history = []
    
    try:
        while True:
            data = await websocket.receive_text()
            message_data = json.loads(data)
            user_message = message_data.get("message")
            
            conversation_history.append({"role": "user", "content": user_message})
            
            full_response = ""
            async for chunk in ai_service.stream_chat_response(
                chart_id=chart_id,
                message=user_message,
                conversation_history=conversation_history
            ):
                full_response += chunk
                await websocket.send_json({"type": "chunk", "content": chunk})
            
            conversation_history.append({"role": "assistant", "content": full_response})
            await websocket.send_json({
                "type": "complete",
                "timestamp": datetime.utcnow().isoformat()
            })
    
    except WebSocketDisconnect:
        pass 
    except Exception as e:
        await websocket.send_json({"type": "error", "message": str(e)})
        await websocket.close()