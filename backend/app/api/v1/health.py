from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.config import get_settings
from app.db import get_db
from app.services.ai_service import ai_assistant
from app.services.fcm_service import fcm_service
from app.websocket.connection_manager import ws_manager

router = APIRouter(tags=["Health & Advisory"])


class AiClassifyRequest(BaseModel):
    content: str = Field(default="", max_length=2000)


@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    db_ok = True
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    settings = get_settings()
    return {
        "status": "ok" if db_ok else "degraded",
        "service": settings.app_name,
        "database": "connected" if db_ok else "error",
        "database_dialect": str(db.bind.dialect.name) if db.bind is not None else "unknown",
        "online_ws_users": len(ws_manager.online_user_ids()),
        "fcm_configured": fcm_service.is_configured,
        "ai_provider": settings.ai_provider,
        "server_time": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/ai/classify")
async def classify_emergency_text(payload: AiClassifyRequest):
    content = payload.content.strip()
    if not content:
        return {"provider": "mock-deterministic", "advisory_only": True, "suggested_department": "NDRF", "suggested_priority": "NORMAL", "summary": ""}
    return await ai_assistant.classify_message(content)
