# System, Android, Web, and Backend Architecture

## 1. System Architecture
```
Android (Compose + Room v5 + WorkManager + STT/TTS + BT/WiFi-P2P/LAN + InternetTransport)
        │  HTTPS / WSS
        ▼
FastAPI Backend (/api/v1 REST + /api/v1/ws WebSocket + Argon2id/JWT + RBAC + Optional AI/FCM)
        │  SQLAlchemy Async + Alembic
        ▼
PostgreSQL Database (13 tables: users, roles, departments, devices, conversations, conversation_members, messages, message_receipts, emergency_alerts, location_updates, refresh_tokens, notifications, audit_logs)
        ▲  HTTPS / WSS
        │
Web App (React 19 + Vite + TypeScript + IndexedDB + Service Worker)
```

## 2. Android Architecture (`ANDROID_ARCHITECTURE.md`)
- **UI Layer:** `MainActivity`, 16 Compose screens, 4 components (`DeliveryStatusIcon` updated for `ACCEPTED`/`READ`), `AppLocalization` (11 languages).
- **ViewModel & Coordinators:** `MainViewModel` delegates hybrid communication to `CommunicationManager`, cloud auth to `AuthenticationManager` + `SecureTokenStorage` + `DeviceRegistration`, Internet messaging to `InternetTransport` + `ApiClient` + `WebSocketManager`, and offline-to-online sync to `SyncManager` + `NetworkMonitor` + `PendingMessageWorker`.
- **Preserved Offline Core:** `BluetoothTransport`, `WifiDirectTransport`, `LanUdpTransport`, `PacketCodec`, `ReliabilityEngine`, `SosAlertManager`, `FacilityDirectory`, `GpsLocationProvider`, `SileroVadDetector`, `OfflineSttEngine`, `OfflineAndroidTtsEngine`.

## 3. Web Architecture (`WEB_ARCHITECTURE.md`)
- `AppContext` manages HttpOnly-cookie session restoration, WebSocket subscription, `navigator.onLine` sync triggers, and IndexedDB persistence (`src/database/indexedDb.ts`).
- 12 accessible routes: `Landing`, `Login`, `Register`, `Dashboard`, `DepartmentDashboard`, `Messages`, `Conversations`, `Sos`, `Location`, `Notifications`, `Settings`, `Admin`.

## 4. Backend Architecture (`BACKEND_ARCHITECTURE.md`)
- Modular FastAPI app (`app/api/v1/*`, `app/websocket/*`, `app/services/*`, `app/models/*`, `app/schemas/*`, `app/core/*`).
- Rate-limiting middleware (`SlidingWindowRateLimiter`), strict CORS, Pydantic v2 validation, and `ws_manager` presence/department channel routing.
