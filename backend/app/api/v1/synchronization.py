from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import EmergencyAlertModel, MessageModel, UserModel
from app.schemas.schemas import (
    SyncPullResponse,
    SyncPushItemResult,
    SyncPushRequest,
    SyncPushResponse,
)
from app.services.messaging_service import persist_and_route_message, to_message_responses, to_sos_responses
from app.websocket.connection_manager import ws_manager

router = APIRouter(prefix="/sync", tags=["Synchronization"])


@router.post("/push", response_model=SyncPushResponse)
async def sync_push(
    req: SyncPushRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    results: list[SyncPushItemResult] = []
    for item in req.messages:
        msg, is_dup = await persist_and_route_message(db, current_user, item)
        results.append(
            SyncPushItemResult(
                idempotency_key=msg.idempotency_key,
                message_id=msg.id,
                status=msg.status,
                duplicate=is_dup,
            )
        )

    now = datetime.now(timezone.utc)
    await ws_manager.send_to_user(
        current_user.id,
        {
            "event": "synchronization.completed",
            "synced_count": len(results),
            "missed_count": 0,
            "server_time": now.isoformat(),
        },
    )
    return SyncPushResponse(accepted=results, server_time=now)


@router.get("/pull", response_model=SyncPullResponse)
async def sync_pull(
    since: datetime | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    msg_stmt = select(MessageModel).where(MessageModel.deleted_at.is_(None))
    if since is not None:
        msg_stmt = msg_stmt.where(MessageModel.server_accepted_at >= since)

    if not current_user.is_admin:
        filters = [
            MessageModel.sender_id == current_user.id,
            MessageModel.receiver_id == current_user.id,
            and_(MessageModel.receiver_id.is_(None), MessageModel.department_id.is_(None)),
        ]
        if current_user.role == "DEPARTMENT" and current_user.department_id:
            filters.append(MessageModel.department_id == current_user.department_id)
        msg_stmt = msg_stmt.where(or_(*filters))

    msg_stmt = msg_stmt.order_by(MessageModel.server_accepted_at.asc()).limit(limit)
    msgs = list((await db.execute(msg_stmt)).scalars().all())
    msg_dtos = await to_message_responses(db, msgs)

    alert_stmt = select(EmergencyAlertModel)
    if since is not None:
        alert_stmt = alert_stmt.where(EmergencyAlertModel.updated_at >= since)
    if not current_user.is_admin:
        alert_filters = [
            EmergencyAlertModel.sender_id == current_user.id,
            EmergencyAlertModel.target_user_id == current_user.id,
            EmergencyAlertModel.target_department_id.is_(None) & EmergencyAlertModel.target_user_id.is_(None),
        ]
        if current_user.role == "DEPARTMENT" and current_user.department_id:
            alert_filters.append(EmergencyAlertModel.target_department_id == current_user.department_id)
        alert_stmt = alert_stmt.where(or_(*alert_filters))

    alert_stmt = alert_stmt.order_by(EmergencyAlertModel.created_at.desc()).limit(limit)
    alerts = list((await db.execute(alert_stmt)).scalars().all())
    alert_dtos = await to_sos_responses(db, alerts)

    return SyncPullResponse(
        messages=msg_dtos,
        alerts=alert_dtos,
        server_time=datetime.now(timezone.utc),
    )
