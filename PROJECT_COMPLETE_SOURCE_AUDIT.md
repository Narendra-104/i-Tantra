# i-Tantra Hybrid Ecosystem — Complete Source Code Audit

**Repository:** `https://github.com/Narendra-104/i-Tantra.git` (`main`, base commit `7165ea5` + local verified fixes)  
**Workspace:** `C:\Users\Narendra\Downloads\iTantra-Hybrid`  
**Original Source Preservation:** `C:\Users\Narendra\Downloads\iTantra` and `iTantra-v29.apk` (SHA-256 `b476ecc764dbb4cc5cb3ef7cdba7c3a423fb9cc9480c357967a7853fce8f78f6`) untouched.

---

## 1. Audited Modules & Responsibilities

| Layer | Key Inspected Files | Role | Audit Outcome |
|---|---|---|---|
| **Backend Core** | `backend/app/main.py`, `config.py`, `db.py`, `core/security.py`, `core/dependencies.py`, `core/rate_limit.py` | FastAPI factory, security headers, CORS, Argon2id/JWT, sliding-window rate limiter, async SQLAlchemy | Clean; added `sslmode`/`channel_binding` mapping for `asyncpg` + security headers + auth brute-force bucket |
| **Backend APIs** | `api/v1/{auth,users,departments,devices,conversations,messages,sos,location,synchronization,notifications,health}.py` | REST `/api/v1/*` surface | Clean; added Pydantic `AiClassifyRequest` (`max_length=2000`) in `health.py`, shared-device FCM isolation in `auth.py`/`devices.py`, and token reuse revocation |
| **Backend Services & WS** | `services/{messaging_service,ai_service,fcm_service,seed}.py`, `websocket/{connection_manager,ws_routes}.py` | Batched DTO serialization, advisory AI, optional FCM, authenticated WebSocket fanout | Clean; eliminated N+1 queries via `to_message_responses` / `to_sos_responses` and enforced 32 KB WS frame limit |
| **Migrations & Schema** | `backend/migrations/env.py`, `0001_initial.py`, `0002_add_message_indexes.py`, `database/schema/schema.sql` | PostgreSQL/SQLite schema & Alembic | Fixed `env.py` to use `normalized_database_url`; added `0002_add_message_indexes.py` matching ORM indexes |
| **Web Frontend** | `web/src/{App.tsx,styles.css}`, `context/AppContext.tsx`, `database/indexedDb.ts`, `services/{apiClient,wsClient,p2pTransport}.ts`, `seo/{routeMeta,useRouteSeo}.ts`, `components/Layout.tsx`, `pages/*.tsx` | React + Vite PWA, IndexedDB queue, Web BLE/Serial/WebRTC, light/dark UI, lazy routes, SEO | Clean; lazy-split 12 secondary routes, fixed Light Mode modal contrast & `Escape` dismissal, added `axe-core` & offline PBKDF2 tests |
| **Android App** | `android/app/src/main/AndroidManifest.xml`, `res/xml/network_security_config.xml`, `backend/authentication/SecureTokenStorage.kt`, `backend/communication/{BleGattBridge,LocalWifiBridgeServer}.kt` | Android Keystore storage, BLE GATT bridge, Hotspot HTTP bridge, Room + WorkManager + RFCOMM/Wi-Fi Direct | Clean; hardened `LocalWifiBridgeServer` CORS/JSON/timeout; Gradle `198/198` unit tests pass |
| **Deployment Configs** | `vercel.json`, `web/vercel.json`, `api/index.py`, `requirements.txt`, `backend/Dockerfile`, `docker-compose.yml` | Vercel static + serverless REST + Docker ASGI + Postgres/Redis | Added `greenlet` to `requirements.txt`, explicit CSP/security headers, and cleaned rewrite regexes |

---

## 2. Issues Identified & Resolved During Audit

1. **Unbounded `/api/v1/ai/classify` payload (`health.py`):** Replaced untyped `payload: dict` with Pydantic `AiClassifyRequest` enforcing `max_length=2000`.
2. **Missing Alembic composite indexes (`0002_add_message_indexes.py`):** `0001_initial.py` omitted `idx_messages_conv_time` and `idx_messages_dept_time` defined on ORM `MessageModel`; added migration `0002` and verified `alembic upgrade head`.
3. **Managed PostgreSQL URL incompatibility (`config.py`, `env.py`):** Mapped `?sslmode=require` -> `?ssl=require` and stripped `channel_binding` for `asyncpg`; updated `migrations/env.py` to use `normalized_database_url`.
4. **N+1 SQL queries (`messaging_service.py`):** Consolidated per-row loops into batched `IN (...)` + `GROUP BY` loaders.
5. **Eager JS bundle weight (`App.tsx`):** Split 12 protected pages into `React.lazy` chunks (entry JS `451.76 kB` -> `367.51 kB`).
6. **Live Vercel deployment drift:** Identified that live `https://itantraa-git-main-ng24.vercel.app/` still serves stale commit `05eeff6` with Root Directory = `web` (`404` on `/api/v1/*`) and preview `X-Robots-Tag: noindex`.
