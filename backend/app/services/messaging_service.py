import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.models import (
    ConversationMemberModel,
    ConversationModel,
    DeviceModel,
    EmergencyAlertModel,
    MessageModel,
    MessageReceiptModel,
    NotificationModel,
    UserModel,
)
from app.schemas.schemas import MessageCreateRequest, MessageResponse, SosResponse
from app.services.fcm_service import fcm_service
from app.websocket.connection_manager import ws_manager


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def build_direct_conv_key(user_a: str, user_b: str) -> str:
    pair = sorted([user_a.strip(), user_b.strip()])
    return f"direct:{pair[0]}:{pair[1]}"


async def resolve_or_create_conversation(
    db: AsyncSession,
    sender: UserModel,
    req: MessageCreateRequest,
) -> Optional[ConversationModel]:
    if req.conversation_id:
        res = await db.execute(select(ConversationModel).where(ConversationModel.id == req.conversation_id))
        conv = res.scalar_one_or_none()
        if conv is not None:
            # Verify permission for DIRECT conversations
            if conv.conversation_type == "DIRECT":
                mem = await db.execute(
                    select(ConversationMemberModel).where(
                        ConversationMemberModel.conversation_id == conv.id,
                        ConversationMemberModel.user_id == sender.id,
                    )
                )
                if mem.scalar_one_or_none() is None:
                    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a member of this conversation")
            return conv

    if req.department_id:
        key = f"dept:{req.department_id}"
        res = await db.execute(select(ConversationModel).where(ConversationModel.conversation_key == key))
        conv = res.scalar_one_or_none()
        if conv is None:
            conv = ConversationModel(
                conversation_key=key,
                conversation_type="DEPARTMENT",
                title=f"{req.department_id} Dispatch Channel",
                department_id=req.department_id,
                created_by=sender.id,
            )
            db.add(conv)
            await db.flush()
        return conv

    if req.receiver_id:
        # Ensure receiver exists
        recv_res = await db.execute(select(UserModel).where(UserModel.id == req.receiver_id, UserModel.deleted_at.is_(None)))
        recv = recv_res.scalar_one_or_none()
        if recv is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Receiver user not found")

        key = build_direct_conv_key(sender.id, req.receiver_id)
        res = await db.execute(select(ConversationModel).where(ConversationModel.conversation_key == key))
        conv = res.scalar_one_or_none()
        if conv is None:
            conv = ConversationModel(
                conversation_key=key,
                conversation_type="DIRECT",
                title=f"Direct: {sender.username} & {recv.username}",
                created_by=sender.id,
            )
            db.add(conv)
            await db.flush()
            db.add(ConversationMemberModel(conversation_id=conv.id, user_id=sender.id))
            if sender.id != recv.id:
                db.add(ConversationMemberModel(conversation_id=conv.id, user_id=recv.id))
            await db.flush()
        return conv

    # Global channel
    key = "global:broadcast"
    res = await db.execute(select(ConversationModel).where(ConversationModel.conversation_key == key))
    conv = res.scalar_one_or_none()
    if conv is None:
        conv = ConversationModel(
            conversation_key=key,
            conversation_type="GLOBAL",
            title="Global Emergency Feed",
            created_by=sender.id,
        )
        db.add(conv)
        await db.flush()
    return conv


async def to_message_responses(db: AsyncSession, msgs: list[MessageModel]) -> list[MessageResponse]:
    """Batch-load sender names and delivery/read receipt counts to avoid N+1 queries."""
    if not msgs:
        return []

    sender_ids = {m.sender_id for m in msgs}
    msg_ids = [m.id for m in msgs]

    sender_rows = (
        await db.execute(select(UserModel.id, UserModel.full_name).where(UserModel.id.in_(sender_ids)))
    ).all()
    sender_names = {uid: name for uid, name in sender_rows}

    delivered_rows = (
        await db.execute(
            select(MessageReceiptModel.message_id, func.count())
            .where(
                MessageReceiptModel.message_id.in_(msg_ids),
                MessageReceiptModel.status.in_(["DELIVERED", "READ"]),
            )
            .group_by(MessageReceiptModel.message_id)
        )
    ).all()
    delivered_counts = {mid: cnt for mid, cnt in delivered_rows}

    read_rows = (
        await db.execute(
            select(MessageReceiptModel.message_id, func.count())
            .where(
                MessageReceiptModel.message_id.in_(msg_ids),
                MessageReceiptModel.status == "READ",
            )
            .group_by(MessageReceiptModel.message_id)
        )
    ).all()
    read_counts = {mid: cnt for mid, cnt in read_rows}

    return [
        MessageResponse(
            id=msg.id,
            legacy_msg_id=msg.legacy_msg_id,
            idempotency_key=msg.idempotency_key,
            conversation_id=msg.conversation_id,
            sender_id=msg.sender_id,
            sender_name=sender_names.get(msg.sender_id),
            receiver_id=msg.receiver_id,
            department_id=msg.department_id,
            message_type=msg.message_type,
            content=msg.content,
            priority=msg.priority,
            language=msg.language,
            sequence_number=msg.sequence_number,
            protocol_version=msg.protocol_version,
            latitude=msg.latitude,
            longitude=msg.longitude,
            accuracy_meters=msg.accuracy_meters,
            status=msg.status,
            client_timestamp=msg.client_timestamp,
            server_accepted_at=msg.server_accepted_at,
            delivered_count=delivered_counts.get(msg.id, 0),
            read_count=read_counts.get(msg.id, 0),
        )
        for msg in msgs
    ]


async def to_message_response(db: AsyncSession, msg: MessageModel) -> MessageResponse:
    return (await to_message_responses(db, [msg]))[0]


async def to_sos_responses(db: AsyncSession, alerts: list[EmergencyAlertModel]) -> list[SosResponse]:
    """Batch-load sender names for SOS alerts to avoid N+1 queries."""
    if not alerts:
        return []
    sender_ids = {a.sender_id for a in alerts}
    sender_rows = (
        await db.execute(select(UserModel.id, UserModel.full_name).where(UserModel.id.in_(sender_ids)))
    ).all()
    sender_names = {uid: name for uid, name in sender_rows}
    return [
        SosResponse(
            id=a.id,
            message_id=a.message_id,
            sender_id=a.sender_id,
            sender_name=sender_names.get(a.sender_id),
            target_department_id=a.target_department_id,
            target_user_id=a.target_user_id,
            emergency_type=a.emergency_type,
            description=a.description,
            severity=a.severity,
            status=a.status,
            latitude=a.latitude,
            longitude=a.longitude,
            accuracy_meters=a.accuracy_meters,
            acknowledged_by=a.acknowledged_by,
            acknowledged_at=a.acknowledged_at,
            resolved_at=a.resolved_at,
            created_at=a.created_at,
            updated_at=a.updated_at,
        )
        for a in alerts
    ]


async def persist_and_route_message(
    db: AsyncSession,
    sender: UserModel,
    req: MessageCreateRequest,
) -> tuple[MessageModel, bool]:
    """
    Persist message idempotently BEFORE acknowledging server acceptance,
    create initial receipts/notifications, and dispatch over WebSocket + optional FCM.
    Returns (message, is_duplicate).
    """
    existing_res = await db.execute(select(MessageModel).where(MessageModel.idempotency_key == req.idempotency_key))
    existing = existing_res.scalar_one_or_none()
    if existing is not None:
        return existing, True

    conv = await resolve_or_create_conversation(db, sender, req)
    now = utc_now()
    msg_id = req.message_id or str(uuid.uuid4())
    # Ensure requested UUID isn't colliding
    if req.message_id:
        id_check = await db.execute(select(MessageModel).where(MessageModel.id == req.message_id))
        if id_check.scalar_one_or_none() is not None:
            msg_id = str(uuid.uuid4())

    msg = MessageModel(
        id=msg_id,
        legacy_msg_id=req.legacy_msg_id,
        idempotency_key=req.idempotency_key,
        conversation_id=conv.id if conv else None,
        sender_id=sender.id,
        receiver_id=req.receiver_id,
        department_id=req.department_id,
        message_type=req.message_type,
        content=req.content.strip(),
        priority=req.priority,
        language=req.language,
        sequence_number=req.sequence_number,
        protocol_version=req.protocol_version,
        latitude=req.location.latitude if req.location else None,
        longitude=req.location.longitude if req.location else None,
        accuracy_meters=req.location.accuracy_meters if req.location else None,
        attachment_metadata=req.attachment_metadata,
        status="ACCEPTED",
        client_timestamp=req.client_timestamp or now,
        server_accepted_at=now,
    )
    db.add(msg)
    if conv is not None:
        conv.updated_at = now

    # If SOS priority/type, also ensure an EmergencyAlert record is created
    if req.priority == "SOS" or req.message_type == "SOS":
        alert = EmergencyAlertModel(
            message_id=msg.id,
            sender_id=sender.id,
            target_department_id=req.department_id,
            target_user_id=req.receiver_id,
            emergency_type=f"{req.department_id or 'GENERAL'}_SOS",
            description=req.content.strip(),
            severity="CRITICAL",
            status="ACTIVE",
            latitude=msg.latitude,
            longitude=msg.longitude,
            accuracy_meters=msg.accuracy_meters,
        )
        db.add(alert)

    # Determine authorized recipients for notifications and push wakeup
    target_user_ids: list[str] = []
    if req.receiver_id:
        target_user_ids = [req.receiver_id]
    elif req.department_id:
        dept_users = await db.execute(
            select(UserModel.id).where(
                UserModel.role == "DEPARTMENT",
                UserModel.department_id == req.department_id,
                UserModel.is_active.is_(True),
                UserModel.deleted_at.is_(None),
            )
        )
        target_user_ids = [uid for uid in dept_users.scalars().all() if uid != sender.id]

    for uid in target_user_ids:
        db.add(MessageReceiptModel(message_id=msg.id, user_id=uid, status="ACCEPTED"))
        cat = "SOS" if (req.priority == "SOS" or req.message_type == "SOS") else "CHAT"
        db.add(
            NotificationModel(
                user_id=uid,
                category=cat,
                title="Emergency SOS Alert" if cat == "SOS" else f"Message from {sender.full_name}",
                body=req.content.strip()[:160],
                reference_id=msg.id,
            )
        )

    await db.commit()
    await db.refresh(msg)

    # Real-time WebSocket dispatch
    msg_dto = (await to_message_response(db, msg)).model_dump(mode="json")
    ws_event = {"event": "message.received", "message": msg_dto}

    if req.receiver_id:
        delivered_ws = await ws_manager.send_to_user(req.receiver_id, ws_event)
        # Echo to sender's other devices
        await ws_manager.send_to_user(sender.id, ws_event)
        if delivered_ws == 0:
            await _dispatch_push_to_users(db, [req.receiver_id], msg)
    elif req.department_id:
        await ws_manager.send_to_department(req.department_id, ws_event, exclude_user_id=sender.id)
        await ws_manager.send_to_user(sender.id, ws_event)
        offline_targets = [uid for uid in target_user_ids if not ws_manager.is_user_online(uid)]
        if offline_targets:
            await _dispatch_push_to_users(db, offline_targets, msg)
    else:
        await ws_manager.broadcast_all(ws_event, exclude_user_id=sender.id)
        await ws_manager.send_to_user(sender.id, ws_event)

    return msg, False


async def _dispatch_push_to_users(db: AsyncSession, user_ids: list[str], msg: MessageModel) -> None:
    if not fcm_service.is_configured or not user_ids:
        return
    res = await db.execute(
        select(DeviceModel.fcm_token).where(
            DeviceModel.user_id.in_(user_ids),
            DeviceModel.is_active.is_(True),
            DeviceModel.fcm_token.is_not(None),
        )
    )
    tokens = [t for t in res.scalars().all() if t]
    if tokens:
        is_sos = msg.priority == "SOS" or msg.message_type == "SOS"
        await fcm_service.send_wakeup_push(
            tokens=tokens,
            event_type="SOS" if is_sos else "MESSAGE",
            reference_id=msg.id,
            title="i-Tantra Emergency Alert" if is_sos else "New i-Tantra Message",
            body="Open i-Tantra to view and synchronize details.",
        )


def user_can_access_message(user: UserModel, msg: MessageModel) -> bool:
    if user.is_admin:
        return True
    if msg.sender_id == user.id or msg.receiver_id == user.id:
        return True
    if msg.department_id is not None:
        return user.role == "DEPARTMENT" and user.department_id == msg.department_id
    # Global broadcast (no receiver_id and no department_id)
    if msg.receiver_id is None and msg.department_id is None:
        return True
    return False
