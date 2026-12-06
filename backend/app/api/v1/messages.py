from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.dependencies import get_current_user
from app.db import get_db
from app.models.models import MessageModel, MessageReceiptModel, UserModel
from app.schemas.schemas import MessageAckRequest, MessageCreateRequest, MessageResponse
from app.services.messaging_service import (
    persist_and_route_message,
    to_message_response,
    to_message_responses,
    user_can_access_message,
)
from app.websocket.connection_manager import ws_manager

router = APIRouter(prefix="/messages", tags=["Messages"])


@router.post("", response_model=MessageResponse, status_code=status.HTTP_201_CREATED)
async def send_message(
    req: MessageCreateRequest,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    msg, _ = await persist_and_route_message(db, current_user, req)
    return await to_message_response(db, msg)


@router.get("", response_model=list[MessageResponse])
async def list_messages(
    conversation_id: str | None = Query(default=None),
    department_id: str | None = Query(default=None),
    peer_user_id: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(MessageModel).where(MessageModel.deleted_at.is_(None))

    if conversation_id:
        stmt = stmt.where(MessageModel.conversation_id == conversation_id)
    if department_id:
        stmt = stmt.where(MessageModel.department_id == department_id)
    if peer_user_id:
        stmt = stmt.where(
            or_(
                and_(MessageModel.sender_id == current_user.id, MessageModel.receiver_id == peer_user_id),
                and_(MessageModel.sender_id == peer_user_id, MessageModel.receiver_id == current_user.id),
            )
        )

    # Authorization filter unless admin
    if not current_user.is_admin:
        access_filters = [
            MessageModel.sender_id == current_user.id,
            MessageModel.receiver_id == current_user.id,
            and_(MessageModel.receiver_id.is_(None), MessageModel.department_id.is_(None)),
        ]
        if current_user.role == "DEPARTMENT" and current_user.department_id:
            access_filters.append(MessageModel.department_id == current_user.department_id)
        stmt = stmt.where(or_(*access_filters))

    stmt = stmt.order_by(MessageModel.client_timestamp.asc()).offset(offset).limit(limit)
    res = await db.execute(stmt)
    items = list(res.scalars().all())
    return await to_message_responses(db, items)


@router.get("/{message_id}", response_model=MessageResponse)
async def get_message(
    message_id: str,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(MessageModel).where(MessageModel.id == message_id, MessageModel.deleted_at.is_(None)))
    msg = res.scalar_one_or_none()
    if msg is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
    if not user_can_access_message(current_user, msg):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return await to_message_response(db, msg)


@router.post("/{message_id}/ack")
async def ack_message(
    message_id: str,
    req: MessageAckRequest | None = None,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _record_receipt(db, current_user, message_id, (req.status if req else "DELIVERED"), (req.device_id if req else None))


@router.post("/{message_id}/read")
async def read_message(
    message_id: str,
    req: MessageAckRequest | None = None,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await _record_receipt(db, current_user, message_id, "READ", (req.device_id if req else None))


async def _record_receipt(
    db: AsyncSession,
    current_user: UserModel,
    message_id: str,
    target_status: str,
    device_id: str | None,
) -> dict:
    res = await db.execute(select(MessageModel).where(MessageModel.id == message_id, MessageModel.deleted_at.is_(None)))
    msg = res.scalar_one_or_none()
    if msg is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
    if not user_can_access_message(current_user, msg):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    now = datetime.now(timezone.utc)
    rec_res = await db.execute(
        select(MessageReceiptModel).where(
            MessageReceiptModel.message_id == msg.id,
            MessageReceiptModel.user_id == current_user.id,
        )
    )
    receipt = rec_res.scalar_one_or_none()
    if receipt is None:
        receipt = MessageReceiptModel(
            message_id=msg.id,
            user_id=current_user.id,
            device_id=device_id,
            status=target_status,
            delivered_at=now,
            read_at=now if target_status == "READ" else None,
        )
        db.add(receipt)
    else:
        if target_status == "READ":
            receipt.status = "READ"
            receipt.delivered_at = receipt.delivered_at or now
            receipt.read_at = now
        elif receipt.status != "READ":
            receipt.status = "DELIVERED"
            receipt.delivered_at = receipt.delivered_at or now

    # Only advance aggregate message status when an authorized non-sender confirms delivery/read
    if current_user.id != msg.sender_id:
        if target_status == "READ":
            msg.status = "READ"
        elif msg.status != "READ":
            msg.status = "DELIVERED"

    await db.commit()

    event_name = "message.read" if target_status == "READ" else "message.delivered"
    await ws_manager.send_to_user(
        msg.sender_id,
        {
            "event": event_name,
            "message_id": msg.id,
            "recipient_user_id": current_user.id,
            "delivered_at": (receipt.delivered_at or now).isoformat(),
            "read_at": receipt.read_at.isoformat() if receipt.read_at else None,
        },
    )
    return {"message_id": msg.id, "status": receipt.status}
