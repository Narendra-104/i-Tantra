# i-Tantra WebSocket Events Contract (`/api/v1/ws`)

Protocol Version: `1.0`

## Connection
- URL: `ws(s)://<host>/api/v1/ws?token=<access_token>&device_id=<optional_device_id>` (also supports HttpOnly cookie auth for Web).
- Backend validates JWT & user active state before accepting WebSocket.

## Server -> Client Events
- `connection.established`: `{ event, user_id, device_id, role, department_id, server_time }`
- `message.ack`: `{ event, message_id, idempotency_key, conversation_id, status: "ACCEPTED", accepted_at }`
- `message.received`: `{ event, message: <HybridMessageEnvelope> }`
- `message.delivered`: `{ event, message_id, recipient_user_id, delivered_at }`
- `message.read`: `{ event, message_id, recipient_user_id, read_at }`
- `message.failed`: `{ event, message_id, idempotency_key, reason }`
- `message.nack`: `{ event, idempotency_key, reason }`
- `user.online`: `{ event, user_id, name, role, department_id }`
- `user.offline`: `{ event, user_id, last_seen_at }`
- `sos.created`: `{ event, alert: <EmergencyAlert> }`
- `sos.updated`: `{ event, alert: <EmergencyAlert> }`
- `location.updated`: `{ event, location: <LocationUpdate> }`
- `synchronization.completed`: `{ event, synced_count, missed_count, server_time }`
- `pong`: `{ event, ts }`

## Client -> Server Events
- `ping`: `{ event: "ping", ts }`
- `message.send`: `{ event: "message.send", payload: <HybridMessageEnvelope> }`
- `message.delivered`: `{ event: "message.delivered", message_id }`
- `message.read`: `{ event: "message.read", message_id }`
- `sos.create`: `{ event: "sos.create", payload: <SosCreate> }`
- `location.update`: `{ event: "location.update", payload: <LocationCreate> }`
