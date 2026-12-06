# Testing Coverage & Execution Report — i-Tantra Hybrid Ecosystem

**Evidence Date:** 2026-12-06

## 1. Automated Execution Summary
| Layer | Command Executed | Scope | Result |
|---|---|---|---|
| **Android Unit Tests** | `.\gradlew.bat testDebugUnitTest --no-daemon` | 21 test suites (20 preserved + `HybridMessageContractTest`) — 198 test cases | **PASS (`198/198` passed)** (`task-386`) |
| **Android APK Build** | `.\gradlew.bat assembleDebug copyApkToHybridRoot` | Full APK with bundled `en`, `hi`, `mr` ONNX STT models | **PASS (`453,204,506` bytes)** (`task-386`) |
| **Backend Pytest** | `python -m pytest -v` | Auth, Refresh Rotation, RBAC, Direct Msg, Idempotency, Receipts, Dept Isolation, Sync Push/Pull, SOS, Location Privacy, WebSocket | **PASS (`7/7` passed)** |
| **Backend Alembic** | `python -m alembic upgrade head` | Initial schema migration `0001_initial` | **PASS** |
| **Web Typecheck & Vitest** | `npm run lint ; npm test ; npm run build` | TypeScript strict check, 4 UI/accessibility/badge component tests, Vite build | **PASS (`4/4` passed, 0 TS errors)** (`task-396`) |
| **Live Uvicorn E2E** | `python tests\integration\test_cross_platform_e2e.py` | Live HTTP+WS Android↔Android, Android↔Web, Web↔Android, Web↔Web, Delivery ACK, SOS+Dept ACK, 10-msg Sync Push & Duplicate Replay | **PASS (`6/6` scenarios passed)** |

## 2. Mandatory Scenario Matrix (Honest Classification)
| Scenario | Automated / Simulated | Physical Device | Notes |
|---|---|---|---|
| Android-to-Android (Internet) | **PASS** (Live WS E2E) | **PENDING HARDWARE** | No ADB device attached (`adb devices` empty) |
| Android-to-Web & Web-to-Android | **PASS** (Live WS E2E) | **PENDING HARDWARE** | Verified end-to-end on live Uvicorn WS server |
| Web-to-Web | **PASS** (Live WS E2E) | N/A (Browser) | Verified on live Uvicorn WS server |
| Bluetooth / Wi-Fi Direct / LAN UDP | **PASS** (Unit/Protocol) | **PENDING HARDWARE** | Hardware RFCOMM/P2P/UDP requires 2 physical Android phones |
| Offline Queue & Sync Recovery | **PASS** (Pytest + E2E + Room) | **PENDING HARDWARE** | Idempotent `/sync/push` & `/sync/pull` verified |
| ACK/NACK & Retry | **PASS** (`ReliabilityEngineTest` + WS ACK) | **PENDING HARDWARE** | Both mesh and WS receipt flows verified |
| SOS & Dept Isolation | **PASS** (`SosRoutingTest` + `test_sos_and_location.py` + E2E) | **PENDING HARDWARE** | 24 Android SOS tests + backend RBAC + live WS SOS passed |
| Background FCM Notifications | **STRUCTURED** | **PENDING CREDENTIALS** | `ITantraFirebaseMessagingService` & `FcmPushService` implemented; requires `google-services.json` + Firebase Admin key |
| Original Feature Regression | **PASS** (`196/196` preserved unit tests) | **PENDING HARDWARE** | `iTantra-v29.apk` and `C:\Users\Narendra\Downloads\iTantra` confirmed untouched |
