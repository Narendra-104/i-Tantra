# Source Reuse Mapping — iTantra to iTantra-Hybrid

**Source Baseline:** `C:\Users\Narendra\Downloads\iTantra` / `iTantra-source-code.zip`  
**Target:** `iTantra-Hybrid/android-app`

---

## 1. Direct Reuse (Copy Unchanged)

| Source File(s) | Destination in `android-app` | Notes |
|---|---|---|
| `ITantraApp.kt` | `.../itantra/ITantraApp.kt` | Minimal extension only if WorkManager/FCM init needed; otherwise keep core DB init. |
| `audio/AudioConfig.kt`, `AudioRecorder.kt`, `TransmissionService.kt` | `.../itantra/audio/*` | Complete reuse; single mic owner & foreground service. |
| `backend/communication/LinkTransport.kt`, `PeerDevice.kt`, `BluetoothTransport.kt`, `WifiDirectTransport.kt`, `LanUdpTransport.kt` | `.../itantra/backend/communication/*` | Reuse verbatim; `TransportType` will be extended with `INTERNET` and `HYBRID` in adaptation. |
| `backend/emergency/FacilityDirectory.kt`, `Haversine.kt`, `SosAlertManager.kt` | `.../itantra/backend/emergency/*` | Complete reuse. |
| `backend/location/GpsLocationProvider.kt` | `.../itantra/backend/location/*` | Complete reuse. |
| `backend/speech/*` (all 14 files) | `.../itantra/backend/speech/*` | Complete reuse. |
| `core/identity/Department.kt`, `Role.kt`, `UserIdentity.kt` | `.../itantra/core/identity/*` | Complete reuse. |
| `core/metrics/*` (all 3 files) | `.../itantra/core/metrics/*` | Complete reuse. |
| `core/protocol/CompressionUtil.kt`, `Crc32Util.kt`, `CrcMismatchException.kt`, `Language.kt`, `Packet.kt`, `PacketCodec.kt`, `PacketPriority.kt`, `PacketType.kt` | `.../itantra/core/protocol/*` | Complete reuse; wire format preserved. |
| `core/reliability/DeliveryState.kt` | `.../itantra/core/reliability/DeliveryState.kt` | Reuse (may add `READ` or track read status separately without breaking existing state names). |
| `data/model/AppNotification.kt`, `data/repository/MetricRepository.kt` | `.../itantra/data/...` | Complete reuse. |
| `frontend/components/*` (all 4 files) | `.../itantra/frontend/components/*` | Complete reuse. |
| `frontend/theme/*` (all 3 files) | `.../itantra/frontend/theme/*` | Complete reuse. |
| `frontend/i18n/AppLocalization.kt` | `.../itantra/frontend/i18n/*` | Complete reuse (additive keys only if needed). |
| `frontend/screens/SplashScreen.kt`, `LanguageScreen.kt`, `RadioScreen.kt`, `DialScreen.kt`, `Dial112Screen.kt`, `TrackMeScreen.kt`, `TtsScreen.kt`, `ManageLanguagesScreen.kt`, `PerformanceScreen.kt`, `DemoScreen.kt`, `ReceiverScreen.kt` | `.../itantra/frontend/screens/*` | Direct reuse; minor additive hooks only if needed. |
| `res/*`, `assets/facilities_directory.json`, `assets/silero_vad.onnx`, `assets/benchmarks/*`, `assets/models/stt/*` | `app/src/main/{res,assets}/*` | Copy all assets (including bundled ONNX models from original directory if building full APK). |
| `test/**/*` & `androidTest/**/*` | `app/src/{test,androidTest}/*` | Reuse all 18 unit test files & 2 instrumented test files for regression suite. |

---

## 2. Copy & Adapt (Minimal Necessary Changes)

| Source File | Adaptation Required | Reason |
|---|---|---|
| `app/build.gradle.kts` & `gradle/libs.versions.toml` | Add OkHttp/Retrofit (or Ktor), Kotlinx Serialization/Moshi, WorkManager, Security-Crypto (`EncryptedSharedPreferences`), Firebase Messaging (optional/configurable via `google-services`), update APK output filename (`iTantra-Hybrid-v1.apk`), remove hardcoded `copyApkToWorkspace` path. | Enable REST, WebSocket, secure token storage, background sync, and FCM without overwriting `iTantra-v29.apk`. |
| `AndroidManifest.xml` | Add FCM service & `WorkManager` / `Connectivity` permissions if needed; keep `usesCleartextTraffic` disabled in release (HTTPS/WSS, configurable debug network security config for local dev). | Enable FCM background notifications and secure network policy. |
| `core/reliability/ReliabilityEngine.kt` | Fix line 203 package reference `org.coresense.itantra.core.protocol.CrcMismatchException`. | Fix pre-existing package mismatch defect. |
| `data/database/AppDatabase.kt`, `MessageEntity.kt`, `ConversationEntity.kt` | Add Room migration `4 -> 5` adding `uuid`, `idempotencyKey`, `syncStatus`, `transportType`, `serverAckedAt`, `deliveredAt`, `readAt` to `messages`, plus a `PendingSyncEntity` / DAO for offline Internet queue. | Support offline-to-online sync, idempotency, and server/delivered/read distinction without breaking existing local schema. |
| `data/repository/IdentityRepository.kt` | Keep local identity API compatible while delegating auth tokens/credentials to `SecureTokenStorage` (`EncryptedSharedPreferences`) and avoiding plaintext password persistence. | Meet security requirements (no plaintext passwords). |
| `data/repository/MessageRepository.kt` | Add methods for `syncStatus` updates, `uuid` lookup/deduplication, and pending upload queries. | Support `SyncManager` and `PendingMessageWorker`. |
| `MainViewModel.kt` | Delegate transport management to `CommunicationManager`, Internet sync to `SyncManager`, and auth to `AuthenticationManager`, preserving all existing public `StateFlow`s and screen methods. | Avoid bloating `MainViewModel` while preserving all UI bindings. |
| `frontend/screens/LoginScreen.kt`, `SignUpScreen.kt`, `SettingsScreen.kt`, `ChatsScreen.kt`, `SosScreen.kt` | Add optional Cloud Login/Register toggle (preserving offline login), Internet transport option + backend URL/status in `SettingsScreen`, and online/sync indicators in `ChatsScreen`/`SosScreen`. | Expose hybrid capabilities while keeping existing UI/flows intact. |
| `proto/i_tantra.proto` | Align `.proto` documentation/schema with fields 12..15 and `PacketType` 5..8 already used in `PacketCodec.kt`. | Keep documentation and schema accurate. |

---

## 3. New Modules Required

### 3.1 Android (`android-app`)
- `backend/communication/InternetTransport.kt`
- `backend/communication/WebSocketManager.kt`
- `backend/communication/ApiClient.kt`
- `backend/communication/CommunicationManager.kt`
- `backend/authentication/AuthenticationManager.kt`
- `backend/authentication/DeviceRegistration.kt`
- `backend/authentication/SecureTokenStorage.kt`
- `backend/synchronization/SyncManager.kt`
- `backend/synchronization/NetworkMonitor.kt`
- `backend/synchronization/PendingMessageWorker.kt`
- `backend/notifications/ITantraFirebaseMessagingService.kt` (graceful when `google-services.json` is absent or configured)
- `core/protocol/HybridMessageContract.kt` (mapping between `Packet` and shared JSON `MessageEnvelope`)

### 3.2 Backend (`backend`), Database (`database`), Web (`web-app`), Shared (`shared`)
- Complete new FastAPI + SQLAlchemy + Alembic + PostgreSQL + WebSocket + Redis-ready backend.
- Complete new React + Vite + TypeScript + IndexedDB + Service Worker web application.
- Shared JSON Schema / OpenAPI / WebSocket event contracts in `shared/`.
