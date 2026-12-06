# i-Tantra Hybrid Ecosystem — API Documentation (`/api/v1`)

All endpoints (except `/health`, `/departments`, `/ai/classify`, `/auth/register`, `/auth/login`, `/auth/refresh`) require authentication via `Authorization: Bearer <access_token>` or `itantra_access_token` `HttpOnly` cookie.

| Domain | Method & Path | Auth | Notes |
|---|---|---|---|
| **Health** | `GET /api/v1/health` | Public | Returns DB connectivity, `database_dialect`, `online_ws_users`, `fcm_configured`, `ai_provider` |
| **Advisory AI** | `POST /api/v1/ai/classify` | Public | Pydantic `AiClassifyRequest` (`content` max 2000 chars); returns advisory classification (`advisory_only: true`) |
| **Auth** | `POST /api/v1/auth/register` | Public | Argon2id password hash, device upsert, issues JWT + rotated refresh token |
| **Auth** | `POST /api/v1/auth/login` | Public | Username/email/mobile login (`401` on bad creds, `403` disabled, brute-force limited) |
| **Auth** | `POST /api/v1/auth/refresh` | Cookie/Body | Single-use rotation + reuse revocation of token chain |
| **Auth** | `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | Bearer/Cookie | Revokes token, clears cookies, returns active `UserResponse` |
| **Departments** | `GET /api/v1/departments`, `GET /{id}`, `GET /{id}/members` | Public / Dept-RBAC | 6 seeded departments (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`); member list restricted |
| **Users** | `GET /api/v1/users`, `GET /{id}`, `PATCH /{id}` | Auth / Self-or-Admin | Non-admins cannot alter `role`, `department_id`, or `is_active` |
| **Devices** | `POST /api/v1/devices/register`, `GET /devices`, `DELETE /{id}` | Auth | Clears stale `fcm_token` on account switches |
| **Conversations** | `POST /api/v1/conversations`, `GET`, `GET /{id}` | Auth | Membership enforced for `DIRECT` and `DEPARTMENT` channels |
| **Messages** | `POST /api/v1/messages`, `GET`, `GET /{id}`, `POST /{id}/ack`, `POST /{id}/read` | Auth | Idempotent persistence via `idempotency_key`; batched DTO queries; emits WS events |
| **SOS** | `POST /api/v1/sos`, `GET`, `GET /{id}`, `PATCH /{id}` | Auth / Dept-or-Admin | Creates linked message + `EmergencyAlertModel`; dispatches WS & FCM push |
| **Location** | `POST /api/v1/location`, `GET /{user_id}` | Auth | Rejects `(0, 0)` coordinates; private location restricted to owner/recipient/authorized dept/admin |
| **Sync** | `POST /api/v1/sync/push`, `GET /api/v1/sync/pull` | Auth | Batched offline push (max 100 items) & incremental pull (`since` timestamp) |
| **Notifications** | `GET /api/v1/notifications`, `POST /{id}/read` | Auth | User-scoped alerts & message wakeup history |
| **WebSocket** | `WS /api/v1/ws?token=<jwt>` | JWT | Supports `ping`/`pong`, `message.send` (32 KB cap) -> `message.ack`/`message.nack`, real-time `message.received`, `sos.created`, `location.updated` |
