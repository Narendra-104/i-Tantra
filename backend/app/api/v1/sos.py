import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import EmergencyAlertModel, UserModel
from app.schemas.schemas import MessageCreateRequest, SosCreateRequest, SosResponse, SosUpdateRequest
from app.services.messaging_service import persist_and_route_message
from app.websocket.connection_manager import ws_manager

router = APIRouter(prefix="/sos", tags=["SOS Emergency"])


async def _to_sos_response(db: AsyncSession, alert: EmergencyAlertModel) -> SosResponse:
    sender_name = (await db.execute(select(UserModel.full_name).where(UserModel.id == alert.sender_id))).scalar_one_or_none()
    return SosResponse(
        id=alert.id,
        message_id=alert.message_id,
        sender_id=alert.sender_id,
        sender_name=sender_name,
        target_department_id=alert.target_department_id,
        target_user_id=alert.target_user_id,
        emergency_type=alert.emergency_type,
        description=alert.description,
        severity=alert.severity,
        status=alert.status,
        latitude=alert.latitude,
        longitude=alert.longitude,
        accuracy_meters=alert.accuracy_meters,
        acknowledged_by=alert.acknowledged_by,
        acknowledged_at=alert.acknowledged_at,
        resolved_at=alert.resolved_at,
        created_at=alert.created_at,
        updated_at=alert.updated_at,
    )


@router.post("", response_model=SosResponse, status_code=status.HTTP_201_CREATED)
async def create_sos(
    req: SosCreateRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    idem_key = req.idempotency_key or str(uuid.uuid4())
    msg_req = MessageCreateRequest(
        idempotency_key=idem_key,
        receiver_id=req.target_user_id,
        department_id=req.target_department_id,
        message_type="SOS",
        content=req.description,
        priority="SOS",
        language=req.language,
        location=req.location,
    )
    msg, _ = await persist_and_route_message(db, current_user, msg_req)
    alert_res = await db.execute(select(EmergencyAlertModel).where(EmergencyAlertModel.message_id == msg.id))
    alert = alert_res.scalar_one_or_none()
    if alert is None:
        alert = EmergencyAlertModel(
            message_id=msg.id,
            sender_id=current_user.id,
            target_department_id=req.target_department_id,
            target_user_id=req.target_user_id,
            emergency_type=req.emergency_type,
            description=req.description,
            severity=req.severity,
            status="ACTIVE",
            latitude=req.location.latitude if req.location else None,
            longitude=req.location.longitude if req.location else None,
            accuracy_meters=req.location.accuracy_meters if req.location else None,
        )
        db.add(alert)
        await db.commit()
        await db.refresh(alert)
    else:
        alert.emergency_type = req.emergency_type
        alert.severity = req.severity
        await db.commit()
        await db.refresh(alert)

    dto = await _to_sos_response(db, alert)
    ws_payload = {"event": "sos.created", "alert": dto.model_dump(mode="json")}
    if alert.target_department_id:
        await ws_manager.send_to_department(alert.target_department_id, ws_payload)
    elif alert.target_user_id:
        await ws_manager.send_to_user(alert.target_user_id, ws_payload)
    else:
        await ws_manager.broadcast_all(ws_payload)
    await ws_manager.send_to_user(current_user.id, ws_payload)
    return dto


@router.get("", response_model=list[SosResponse])
async def list_sos(
    status_filter: str | None = Query(default=None, alias="status"),
    department_id: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(EmergencyAlertModel)
    if status_filter:
        stmt = stmt.where(EmergencyAlertModel.status == status_filter)
    if department_id:
        stmt = stmt.where(EmergencyAlertModel.target_department_id == department_id)

    if not current_user.is_admin:
        filters = [
            EmergencyAlertModel.sender_id == current_user.id,
            EmergencyAlertModel.target_user_id == current_user.id,
            EmergencyAlertModel.target_department_id.is_(None) & EmergencyAlertModel.target_user_id.is_(None),
        ]
        if current_user.role == "DEPARTMENT" and current_user.department_id:
            filters.append(EmergencyAlertModel.target_department_id == current_user.department_id)
        stmt = stmt.where(or_(*filters))

    stmt = stmt.order_by(EmergencyAlertModel.created_at.desc()).offset(offset).limit(limit)
    res = await db.execute(stmt)
    return [await _to_sos_response(db, a) for a in res.scalars().all()]


@router.get("/{alert_id}", response_model=SosResponse)
async def get_sos(
    alert_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(EmergencyAlertModel).where(EmergencyAlertModel.id == alert_id))
    alert = res.scalar_one_or_none()
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="SOS alert not found")
    if not _can_view_sos(current_user, alert):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return await _to_sos_response(db, alert)


@router.patch("/{alert_id}", response_model=SosResponse)
async def update_sos(
    alert_id: str,
    req: SosUpdateRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(EmergencyAlertModel).where(EmergencyAlertModel.id == alert_id))
    alert = res.scalar_one_or_none()
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="SOS alert not found")

    is_dept_authorized = (
        current_user.role == "DEPARTMENT"
        and (alert.target_department_id is None or alert.target_department_id == current_user.department_id)
    )
    is_owner_cancel = alert.sender_id == current_user.id and req.status == "CANCELLED"
    if not (current_user.is_admin or is_dept_authorized or is_owner_cancel):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only authorized responders or admins can update SOS status")

    now = datetime.now(timezone.utc)
    alert.status = req.status
    if req.status in ("ACKNOWLEDGED", "DISPATCHED") and alert.acknowledged_by is None:
        alert.acknowledged_by = current_user.id
        alert.acknowledged_at = now
    if req.status in ("RESOLVED", "CANCELLED"):
        alert.resolved_at = now
    alert.updated_at = now

    await db.commit()
    await db.refresh(alert)

    dto = await _to_sos_response(db, alert)
    ws_payload = {"event": "sos.updated", "alert": dto.model_dump(mode="json")}
    await ws_manager.send_to_user(alert.sender_id, ws_payload)
    if alert.target_department_id:
        await ws_manager.send_to_department(alert.target_department_id, ws_payload)
    return dto


def _can_view_sos(user: UserModel, alert: EmergencyAlertModel) -> bool:
    if user.is_admin:
        return True
    if alert.sender_id == user.id or alert.target_user_id == user.id:
        return True
    if alert.target_department_id and user.role == "DEPARTMENT" and user.department_id == alert.target_department_id:
        return True
    if alert.target_department_id is None and alert.target_user_id is None:
        return True
    return False
