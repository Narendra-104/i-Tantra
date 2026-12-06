# i-Tantra Hybrid Ecosystem (`i-Tantra`)

Unified **Android + Web + Offline Mesh + Internet** Emergency Communication Platform extending the original `iTantra` offline mesh radio into a full-stack hybrid ecosystem.

> **Preservation Guarantee:** The original project (`C:\Users\Narendra\Downloads\iTantra`) and `iTantra-v29.apk` are completely untouched. All new Android, Web, Backend, and Database work lives exclusively inside `iTantra-Hybrid`.

---

## Ecosystem Components

1. **Android Application (`android/` -> `i-Tantra-Hybrid.apk`)**
   - Preserves all offline capabilities: Bluetooth RFCOMM/SPP, Wi-Fi Direct (P2P), Hotspot/LAN UDP, CRC32 Deflate binary packets, `ReliabilityEngine`, Room DB (`AppDatabase` v5), SOS hold & alarm, 6-department routing, GPS Track-Me, Silero VAD, Offline 11-language STT (`en`, `hi`, `mr` ONNX models bundled), and Offline Android TTS.
   - Adds hybrid Internet stack: `InternetTransport`, `WebSocketManager`, `ApiClient`, `AuthenticationManager`, `SecureTokenStorage` (Android Keystore), `CommunicationManager`, `NetworkMonitor`, `SyncManager`, `PendingMessageWorker` (WorkManager), and `ITantraFirebaseMessagingService`.
2. **FastAPI Backend (`backend/`)**
   - Versioned `/api/v1` REST APIs, Argon2id password hashing, JWT + rotating refresh tokens, HttpOnly cookie + Bearer auth, `/api/v1/ws` WebSocket server, RBAC (`USER`, `DEPARTMENT`), 6 disaster departments, SOS management, location privacy enforcement, idempotent `/sync/push` & `/sync/pull`, optional AI emergency classifier (`AI_PROVIDER=mock`), and optional FCM push trigger.
3. **PostgreSQL Database (`database/`)**
   - Full relational schema (`schema.sql`), seed data (`seed_data.sql`), and Alembic migrations (`backend/migrations/`).
4. **Web Application (`web/`)**
   - Responsive React + Vite + TypeScript app with 12 pages, IndexedDB offline storage & queue, Service Worker shell caching, real-time WebSocket updates, light/dark themes, and WCAG 2.2 AA accessibility features.

---

## Quick Start

### 1. Backend
```powershell
cd backend
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 2. Web Application
```powershell
cd web
npm install
npm run dev
```

### 3. Android Application
```powershell
cd android
.\gradlew.bat testDebugUnitTest assembleDebug copyApkToHybridRoot
```
Output APK: `i-Tantra-Hybrid.apk`

### 4. Docker Compose (Optional Full Stack with PostgreSQL & Redis)
```powershell
copy .env.example .env
docker compose up --build
```
