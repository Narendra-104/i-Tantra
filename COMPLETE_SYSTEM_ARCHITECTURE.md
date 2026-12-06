# i-Tantra Hybrid Ecosystem — Complete System Architecture

## 1. Hybrid Topology Overview

i-Tantra combines **offline peer-to-peer local transports** with an **Internet-connected FastAPI + WebSocket + PostgreSQL backbone** so emergency teams and citizens stay connected across network blackouts and city-scale emergencies.

```mermaid
flowchart LR
  subgraph Field["Offline Field Mesh (Zero Internet)"]
    A1["Android Device A (RFCOMM / BLE GATT / Wi-Fi Direct 8988 / LAN UDP 8989 / Hotspot Bridge 8765)"]
    A2["Android Device B"]
    W1["Web Browser (Web Bluetooth NUS / Serial COM / WebRTC DataChannel / Local IP HTTP)"]
    A1 <-->|RFCOMM / Wi-Fi Direct / UDP| A2
    A1 <-->|BLE GATT / Hotspot :8765| W1
  end

  subgraph Cloud["Internet Backbone"]
    FE["Vercel Frontend CDN (web/dist SPA + Prerendered SEO)"]
    API["FastAPI + Uvicorn ASGI (/api/v1/* REST + /api/v1/ws WebSocket)"]
    DB["PostgreSQL (SQLAlchemy Async + asyncpg + Alembic)"]
    REDIS["Redis (Optional Multi-Instance Pub/Sub)"]
    FCM["Firebase Cloud Messaging (Optional Wakeup Push)"]
  end

  A1 <-->|HTTPS + WSS + WorkManager Sync| API
  W1 <-->|HTTPS + WSS + IndexedDB Queue| API
  FE --> W1
  API <--> DB
  API <--> REDIS
  API --> FCM
```

---

## 2. Core Data Flows

1. **Authentication & Session Continuity:**
   - Online login/registration hashes passwords with **Argon2id**, issues short-lived **HS256 access JWTs**, rotates SHA-256-hashed **refresh tokens** with reuse revocation, and stores credentials cleanly (Android: Keystore `EncryptedSharedPreferences`; Web: memory bearer + `HttpOnly` cookie + salted PBKDF2 IndexedDB offline verifier).
2. **Reliable Cross-Platform Messaging (`A<->A`, `A<->W`, `W<->W`):**
   - Messages carry client-generated `idempotency_key`. Server persists to PostgreSQL BEFORE returning `message.ack` (`status=ACCEPTED`), then routes real-time over WebSockets (`user` / `department` / `broadcast_all`) and records `DELIVERED` / `READ` receipts.
3. **Offline-First Synchronization:**
   - Android queues outbound items in Room and flushes via WorkManager; Web queues in IndexedDB (`pending_queue`) and flushes via `POST /api/v1/sync/push` + `GET /api/v1/sync/pull` upon reconnection.
4. **Hosting Split Recommendation (Vercel + Persistent ASGI):**
   - **Frontend (`web/`):** Vercel static CDN (`vercel.json`) serves Vite SPA, prerendered public routes, security headers, and CSP.
   - **Backend (`backend/`):** Persistent ASGI host (`backend/Dockerfile`: `alembic upgrade head && uvicorn app.main:app`) handles both REST and persistent `/api/v1/ws` WebSocket connections, backed by managed PostgreSQL. *(Vercel `api/index.py` remains compatible only for stateless HTTP REST calls when Root Directory = `.`.)*
