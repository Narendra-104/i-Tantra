# Hybrid Target Architecture — iTantra Hybrid Ecosystem

**Goal:** Unify the offline-first Android mesh radio (`Bluetooth`, `Wi-Fi Direct`, `LAN UDP`) with a shared Internet communication backbone (`FastAPI` + `WebSocket` + `PostgreSQL`) and a responsive `React + Vite + TypeScript` Web application.

---

## 1. High-Level System Topology

```
┌────────────────────────────────────────┐          ┌────────────────────────────────────────┐
│           ANDROID APP (Kotlin)         │          │         WEB APP (React + Vite)         │
│                                        │          │                                        │
│  [Existing UI + STT/TTS + SOS + GPS]   │          │  [Login / Dashboard / Chat / SOS /     │
│                  │                     │          │   Departments / Location / Settings]     │
│        [CommunicationManager]          │          │                  │                     │
│     ┌──────┬─────┴─────┬────────┐      │          │     [IndexedDB + Pending Queue + SW]   │
│     ▼      ▼           ▼        ▼      │          │                  │                     │
│  [BT]  [Wi-Fi P2P] [LAN UDP] [Internet]│          │         [REST + WSS Client]          │
│                                 │      │          │                  │                     │
│  [Room DB + SyncManager + WorkManager] │          └──────────────────┼─────────────────────┘
└─────────────────────────────────┼──────┘                             │
                                  │ HTTPS / WSS                        │ HTTPS / WSS
                                  ▼                                    ▼
                        ┌────────────────────────────────────────────────────┐
                        │            SHARED BACKEND (FastAPI)                │
                        │  • REST API (/api/v1/*)                            │
                        │  • Authenticated WebSocket (/api/v1/ws)            │
                        │  • ConnectionManager + Presence + ACK/NACK         │
                        │  • Optional Redis Pub/Sub for multi-worker scale   │
                        │  • FCM Push Trigger (for offline Android wakeup)   │
                        └─────────────────────────┬──────────────────────────┘
                                                  │ SQLAlchemy (async) + Alembic
                                                  ▼
                        ┌────────────────────────────────────────────────────┐
                        │               PostgreSQL Database                  │
                        │  users, devices, departments, department_members,  │
                        │  conversations, conversation_members, messages,    │
                        │  message_receipts, sos_alerts, location_updates,   │
                        │  notifications, refresh_tokens                     │
                        └────────────────────────────────────────────────────┘
```

---

## 2. Four-Transport Hybrid Model (`CommunicationManager`)

1. **Bluetooth RFCOMM (`BLUETOOTH_RFCOMM`):** Existing nearby Android-to-Android P2P (~15–30 m). Zero Internet dependency.
2. **Wi-Fi Direct (`WIFI_DIRECT`):** Existing nearby Android-to-Android P2P (~80–120 m). Zero Internet dependency.
3. **Hotspot / LAN UDP (`LAN_UDP`):** Existing local subnet broadcast/unicast on UDP `8989`. Zero Internet dependency.
4. **Internet (`INTERNET`):** FastAPI REST + authenticated WebSocket (`WSS`), supporting Android↔Android (cross-network/cross-city), Android↔Web, and Web↔Web.

**Selection & Fallback Rules:**
- Manual transport selection is always exposed to the operator (`SettingsScreen` / quick selector).
- Optional **Hybrid / Auto** mode never assumes Internet availability means the recipient is online:
  - Messages sent via Internet are persisted in Room (`QUEUED`/`PENDING_SYNC`) and uploaded when Internet is reachable.
  - The server returns **Server Accepted** (`message.ack` / `SERVER_ACCEPTED`), which is strictly distinct from **Delivered to Recipient** (`message.delivered`) and **Read by Recipient** (`message.read`).
  - Local mesh transports remain 100% functional when Internet is completely absent.

---

## 3. Dual-Protocol Mapping (`Packet` <-> `HybridMessageEnvelope`)

- **Local Mesh Wire Format (Preserved):** `PacketCodec` binary Protobuf wire + Deflate + CRC32 (`msgId: Long`).
- **Internet JSON Envelope:**
  - `message_id`: UUID v4 (globally unique)
  - `legacy_msg_id`: optional 64-bit integer (for Android Room/mesh correlation)
  - `idempotency_key`: UUID v4 (prevents duplicates on retry/reconnection)
  - `protocol_version`: `"1.0"`
  - `sender_id`, `receiver_id`, `conversation_id`, `department_id`
  - `message_type`: `DATA | SOS | LOCATION | CALL_SIGNAL | CALL_TRANSCRIPT | SYSTEM`
  - `content`, `priority` (`NORMAL | URGENT | SOS`), `language` (11 supported codes), `timestamp` (UTC ISO-8601 + epoch ms), `sequence_number`, `location` (`lat`, `lon`, `accuracy_meters` when authorized).

---

## 4. Delivery & Synchronization State Machine

| Stage | Meaning | Proof Source |
|---|---|---|
| `QUEUED` / `PENDING_SYNC` | Saved locally (Room / IndexedDB), not yet accepted by server or mesh peer | Local DB insert |
| `SERVER_ACCEPTED` | Backend persisted message to PostgreSQL | Server `message.ack` or HTTP `201`/`200` |
| `DELIVERED` | Mesh peer sent binary `ACK`, OR remote client confirmed receipt via WebSocket `message.delivered` | Peer ACK / `message_receipts.delivered_at` |
| `READ` | Recipient viewed message in UI | Recipient `message.read` / `message_receipts.read_at` |
| `FAILED` | Mesh retries exhausted or backend rejected/expired | `ReliabilityEngine` / server `message.failed` |

---

## 5. Security Architecture

- **Passwords:** Argon2id (`argon2-cffi` / `passlib[argon2]`).
- **Tokens:** Short-lived JWT access tokens (e.g., 15 min) + opaque rotating refresh tokens stored hashed in `refresh_tokens` table.
- **Web Storage:** HttpOnly + Secure + SameSite cookies for auth tokens (no `localStorage` access tokens).
- **Android Storage:** `EncryptedSharedPreferences` (`MasterKey` / Android Keystore).
- **Authorization:** RBAC (`USER`, `DEPARTMENT`) + department membership verification before delivering department messages, private chats, SOS alerts, or authorized location updates.
- **Validation & Hardening:** Pydantic v2 schemas, parameterized SQLAlchemy queries, rate limiting, strict CORS origins, and environment-based secrets.
