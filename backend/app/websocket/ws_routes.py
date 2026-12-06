import json
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from app.core.security import decode_access_token
from app.db import AsyncSessionLocal
from app.models.models import UserModel
from app.schemas.schemas import LocationCreateRequest, MessageCreateRequest, SosCreateRequest
from app.services.messaging_service import persist_and_route_message
from app.api.v1.messages import _record_receipt
from app.websocket.connection_manager import ws_manager

router = APIRouter(tags=["WebSocket"])


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: Optional[str] = None, device_id: Optional[str] = None):
    raw_token = token or websocket.cookies.get("itantra_access_token")
    if not raw_token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Missing token")
        return

    payload = decode_access_token(raw_token)
    if not payload or "sub" not in payload:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Invalid or expired token")
        return

    user_id = str(payload["sub"])
    session_factory = getattr(websocket.app.state, "session_maker", AsyncSessionLocal)

    async with session_factory() as db:
        res = await db.execute(select(UserModel).where(UserModel.id == user_id, UserModel.deleted_at.is_(None)))
        user = res.scalar_one_or_none()
        if user is None or not user.is_active:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="User unavailable")
            return
        user.is_online = True
        user.last_seen_at = datetime.now(timezone.utc)
        await db.commit()
        user_role = user.role
        user_dept = user.department_id
        user_name = user.full_name

    client = await ws_manager.connect(
        websocket=websocket,
        user_id=user_id,
        role=user_role,
        department_id=user_dept,
        device_id=device_id or payload.get("device_id"),
    )

    await ws_manager.send_to_user(
        user_id,
        {
            "event": "connection.established",
            "user_id": user_id,
            "device_id": client.device_id,
            "role": user_role,
            "department_id": user_dept,
            "server_time": datetime.now(timezone.utc).isoformat(),
        },
    )
    await ws_manager.broadcast_all(
        {
            "event": "user.online",
            "user_id": user_id,
            "name": user_name,
            "role": user_role,
            "department_id": user_dept,
        },
        exclude_user_id=user_id,
    )

    try:
        while True:
            raw_text = await websocket.receive_text()
            if len(raw_text) > 32768:
                await websocket.send_text(
                    json.dumps({"event": "message.nack", "reason": "Payload exceeds 32KB frame limit"})
                )
                continue
            try:
                data = json.loads(raw_text)
            except json.JSONDecodeError:
                await websocket.send_text(json.dumps({"event": "message.nack", "reason": "Malformed JSON"}))
                continue

            event = data.get("event")
            if event == "ping":
                await websocket.send_text(
                    json.dumps({"event": "pong", "ts": data.get("ts") or datetime.now(timezone.utc).isoformat()})
                )
            elif event == "message.send":
                raw_payload = data.get("payload") or {}
                try:
                    msg_req = MessageCreateRequest(**raw_payload)
                except Exception as exc:
                    await websocket.send_text(
                        json.dumps(
                            {
                                "event": "message.nack",
                                "idempotency_key": raw_payload.get("idempotency_key"),
                                "reason": str(exc),
                            }
                        )
                    )
                    continue

                async with session_factory() as db:
                    user = (await db.execute(select(UserModel).where(UserModel.id == user_id))).scalar_one()
                    msg, is_dup = await persist_and_route_message(db, user, msg_req)
                    await websocket.send_text(
                        json.dumps(
                            {
                                "event": "message.ack",
                                "message_id": msg.id,
                                "idempotency_key": msg.idempotency_key,
                                "conversation_id": msg.conversation_id,
                                "status": "ACCEPTED",
                                "duplicate": is_dup,
                                "accepted_at": msg.server_accepted_at.isoformat(),
                            }
                        )
                    )
            elif event in ("message.delivered", "message.read"):
                msg_id = data.get("message_id")
                if not msg_id:
                    continue
                target_status = "READ" if event == "message.read" else "DELIVERED"
                async with session_factory() as db:
                    user = (await db.execute(select(UserModel).where(UserModel.id == user_id))).scalar_one()
                    try:
                        await _record_receipt(db, user, str(msg_id), target_status, client.device_id)
                    except Exception as exc:
                        await websocket.send_text(json.dumps({"event": "message.failed", "message_id": msg_id, "reason": str(exc)}))
            elif event == "sos.create":
                raw_payload = data.get("payload") or {}
                try:
                    sos_req = SosCreateRequest(**raw_payload)
                except Exception as exc:
                    await websocket.send_text(json.dumps({"event": "message.nack", "reason": str(exc)}))
                    continue
                import uuid as _uuid
                msg_req = MessageCreateRequest(
                    idempotency_key=sos_req.idempotency_key or str(_uuid.uuid4()),
                    receiver_id=sos_req.target_user_id,
                    department_id=sos_req.target_department_id,
                    message_type="SOS",
                    content=sos_req.description,
                    priority="SOS",
                    language=sos_req.language,
                    location=sos_req.location,
                )
                async with session_factory() as db:
                    user = (await db.execute(select(UserModel).where(UserModel.id == user_id))).scalar_one()
                    msg, _ = await persist_and_route_message(db, user, msg_req)
                    await websocket.send_text(
                        json.dumps(
                            {
                                "event": "message.ack",
                                "message_id": msg.id,
                                "idempotency_key": msg.idempotency_key,
                                "status": "ACCEPTED",
                                "accepted_at": msg.server_accepted_at.isoformat(),
                            }
                        )
                    )
            elif event == "location.update":
                raw_payload = data.get("payload") or {}
                try:
                    loc_req = LocationCreateRequest(**raw_payload)
                    if loc_req.latitude == 0.0 and loc_req.longitude == 0.0:
                        raise ValueError("Zero coordinates rejected")
                except Exception as exc:
                    await websocket.send_text(json.dumps({"event": "message.nack", "reason": str(exc)}))
                    continue
                from app.models.models import LocationUpdateModel
                async with session_factory() as db:
                    loc = LocationUpdateModel(
                        user_id=user_id,
                        device_id=client.device_id,
                        latitude=loc_req.latitude,
                        longitude=loc_req.longitude,
                        accuracy_meters=loc_req.accuracy_meters,
                        is_emergency=loc_req.is_emergency,
                        shared_with_department_id=loc_req.shared_with_department_id,
                        shared_with_user_id=loc_req.shared_with_user_id,
                        recorded_at=loc_req.recorded_at or datetime.now(timezone.utc),
                    )
                    db.add(loc)
                    await db.commit()
                    await db.refresh(loc)
                    payload_out = {
                        "event": "location.updated",
                        "location": {
                            "id": loc.id,
                            "user_id": user_id,
                            "latitude": loc.latitude,
                            "longitude": loc.longitude,
                            "accuracy_meters": loc.accuracy_meters,
                            "is_emergency": loc.is_emergency,
                            "recorded_at": loc.recorded_at.isoformat(),
                        },
                    }
                    if loc_req.shared_with_user_id:
                        await ws_manager.send_to_user(loc_req.shared_with_user_id, payload_out)
                    elif loc_req.shared_with_department_id:
                        await ws_manager.send_to_department(loc_req.shared_with_department_id, payload_out)
                    elif loc_req.is_emergency:
                        await ws_manager.broadcast_all(payload_out, exclude_user_id=user_id)
    except WebSocketDisconnect:
        pass
    finally:
        went_offline = await ws_manager.disconnect(client)
        if went_offline:
            now = datetime.now(timezone.utc)
            async with session_factory() as db:
                user = (await db.execute(select(UserModel).where(UserModel.id == user_id))).scalar_one_or_none()
                if user:
                    user.is_online = False
                    user.last_seen_at = now
                    await db.commit()
            await ws_manager.broadcast_all(
                {"event": "user.offline", "user_id": user_id, "last_seen_at": now.isoformat()},
                exclude_user_id=user_id,
            )
