# Problem Statement & Proposed Solution

## Problem Statement
Conventional emergency messaging platforms depend solely on continuous Internet connectivity or a single communication channel. During floods, earthquakes, cyclones, landslides, or cellular tower failures, citizens and rescue squads lose connectivity precisely when rapid SOS coordination is most critical. Conversely, pure local mesh apps cannot reach remote command centers or web dispatchers across cities when Internet IS available.

## Proposed Solution
i-Tantra Hybrid Ecosystem combines **offline-first Android mesh radio** (Bluetooth RFCOMM, Wi-Fi Direct, LAN UDP, offline STT/TTS, offline facility directory) with a **central FastAPI + WebSocket + PostgreSQL Internet backbone** and a **responsive React + TypeScript Web console**.

| Challenge | i-Tantra Hybrid Solution |
|---|---|
| Zero cellular / zero Internet field zone | Preserved Bluetooth, Wi-Fi Direct, and Hotspot UDP mesh with binary CRC32 packets & `ReliabilityEngine`. |
| Cross-city citizen-to-department coordination | Authenticated FastAPI REST + `/api/v1/ws` WebSocket connecting Android and Web clients. |
| Network drops & duplicate retries | Room (`pending_sync_messages`) + IndexedDB (`pending_queue`) + WorkManager + backend `idempotency_key` deduplication. |
| False "delivered" indicators | Explicit separation of `ACCEPTED` (server persisted), `DELIVERED` (recipient device confirmed), and `READ`. |
| Multilingual emergency communication | Preserved 11-language Android localization + bundled `en`/`hi`/`mr` ONNX STT models + offline TTS. |
