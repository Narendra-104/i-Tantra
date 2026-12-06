# Project Overview — i-Tantra Hybrid Ecosystem

**i-Tantra Hybrid Ecosystem** unifies offline peer-to-peer emergency communication with Internet-backed real-time messaging across Android devices and Web responders.

- **Offline Layer (Android Mesh):** Operates without cellular or Internet infrastructure over Bluetooth RFCOMM, Wi-Fi Direct, and local Hotspot UDP using compact binary Protobuf-wire packets (~40–80 bytes), Deflate compression, CRC32 integrity verification, and offline neural speech-to-text / text-to-speech.
- **Online Layer (Shared FastAPI + WebSocket + PostgreSQL):** Connects Android users in different cities, Web citizens, and emergency department command desks (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`) over HTTPS and WSS with strict authorization and persistent PostgreSQL storage.
- **Hybrid Bridge (`CommunicationManager` + `SyncManager` + IndexedDB):** Messages created offline are stored locally with UUID `idempotency_key` values and synchronized automatically once Internet returns, while preserving strict distinction between `PENDING`, `ACCEPTED` (server stored), `DELIVERED` (recipient device ACK), and `READ`.
