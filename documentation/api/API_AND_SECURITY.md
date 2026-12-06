# API, WebSocket, Protocol, Sync & Security Documentation

## 1. REST API Endpoints (`/api/v1`)
- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- **Users & Departments:** `GET /users`, `GET /users/{user_id}`, `PATCH /users/{user_id}`, `GET /departments`, `GET /departments/{department_id}`, `GET /departments/{department_id}/members`
- **Devices:** `POST /devices/register`, `GET /devices`, `DELETE /devices/{device_id}`
- **Conversations:** `POST /conversations`, `GET /conversations`, `GET /conversations/{conversation_id}`
- **Messages:** `POST /messages`, `GET /messages`, `GET /messages/{message_id}`, `POST /messages/{message_id}/ack`, `POST /messages/{message_id}/read`
- **SOS:** `POST /sos`, `GET /sos`, `GET /sos/{alert_id}`, `PATCH /sos/{alert_id}`
- **Location:** `POST /location`, `GET /location/{user_id}`
- **Sync & Health:** `POST /sync/push`, `GET /sync/pull`, `GET /health`, `POST /ai/classify`

## 2. WebSocket Protocol (`/api/v1/ws`)
- Authenticates via `?token=<jwt>` or `itantra_access_token` HttpOnly cookie.
- Client events: `ping`, `message.send`, `message.delivered`, `message.read`, `sos.create`, `location.update`.
- Server events: `connection.established`, `pong`, `message.ack`, `message.nack`, `message.received`, `message.delivered`, `message.read`, `message.failed`, `user.online`, `user.offline`, `sos.created`, `sos.updated`, `location.updated`, `synchronization.completed`.

## 3. Security Architecture
- Argon2id password hashing (`argon2-cffi`); Android offline verifier uses PBKDF2-HMAC-SHA256 inside Android Keystore `EncryptedSharedPreferences`.
- Short-lived JWT access tokens (15 min) + rotating SHA-256-hashed refresh tokens.
- Web stores session tokens in HttpOnly + SameSite cookies (never `localStorage`).
- Rate limiting (`SlidingWindowRateLimiter`), parameterized SQLAlchemy ORM queries, strict department/conversation authorization, and coordinate validation.
