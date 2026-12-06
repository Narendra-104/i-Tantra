# User & Developer Guide — i-Tantra Hybrid Ecosystem

## User Guide (Android & Web)
1. **Sign Up / Login:** Register as `USER` or `DEPARTMENT` (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`). Android supports both offline local login and cloud synchronization when Internet is reachable.
2. **Offline Mesh Radio (Android):** Select `Bluetooth (RFCOMM / SPP)`, `Wi-Fi Direct (P2P)`, or `Local Hotspot (UDP Broadcast)` in *Link & Network Settings*. Use PTT or Continuous Call with offline 11-language STT/TTS.
3. **Hybrid Internet Mode (Android + Web):** Select `Internet (FastAPI + WebSocket)` in *Link & Network Settings* or log into the Web app (`http://localhost:5173`). Offline messages automatically queue in Room (`pending_sync_messages`) or Web IndexedDB (`pending_queue`) and flush when connectivity returns.
4. **SOS Emergency Dispatch:** Hold the SOS button (Android) or submit the SOS Emergency Center form (Web) with optional GPS coordinates. Department responders acknowledge and update incident status (`ACTIVE -> ACKNOWLEDGED -> DISPATCHED -> RESOLVED`).

## Developer Guide
- **Repository Separation:** Original `C:\Users\Narendra\Downloads\iTantra` and `iTantra-v29.apk` must remain untouched.
- **Shared Protocol Contract:** `shared/protocol/message.schema.json` and `android/.../core/protocol/HybridMessageContract.kt`.
- **Running Tests:**
  - Android: `cd android ; .\gradlew.bat testDebugUnitTest`
  - Backend: `cd backend ; python -m pytest -v`
  - Web: `cd web ; npm run lint ; npm test ; npm run build`
  - Cross-Platform Integration: `python tests/integration/test_cross_platform_e2e.py`
