# Existing Feature Inventory — iTantra (v29 / `org.coresense.itantra`)

**Audit Date:** 2026-12-06  
**Audited Baseline:** `C:\Users\Narendra\Downloads\iTantra` (APK: `iTantra-v29.apk`, 451,681,813 bytes) & `iTantra-source-code.zip`  
**Audit Scope:** Complete code-level inspection of Gradle config, `AndroidManifest.xml`, all Kotlin files, Room entities/DAOs, transports, speech/audio, emergency/location, Compose screens, and unit/instrumented tests.

---

## 1. Feature Classification Summary

| Category | Feature | Status | Verified Implementation |
|---|---|---|---|
| **Transports** | Bluetooth RFCOMM / SPP | **Verified Implemented** | `BluetoothTransport.kt` — `listenUsingRfcommWithServiceRecord`, `SPP_UUID` (`00001101-...`), discovery, bonded peers, length-prefixed framing (`writeShort` + bytes, 1..8192). |
| **Transports** | Wi-Fi Direct (P2P) | **Verified Implemented** | `WifiDirectTransport.kt` — `WifiP2pManager`, GO negotiation, `ServerSocket` / `Socket` on TCP port `8988`, length-prefixed framing. |
| **Transports** | LAN / Hotspot UDP | **Verified Implemented** | `LanUdpTransport.kt` — `DatagramSocket` on UDP port `8989`, `MulticastLock`, subnet/global broadcast + unicast fallback to discovered peers, manual IP peer entry. |
| **Transports** | Internet / Cloud Transport | **Missing** | No REST client, WebSocket client, or cloud sync exists in Android source. |
| **Protocol** | Binary Protobuf-Wire Packet Codec | **Verified Implemented** | `Packet.kt`, `PacketCodec.kt` — hand-rolled wire tags 1..15 (`msgId`, `senderId`, `seq`, `lang`, `priority`, `text`, `timestamp`, `lat`, `lon`, `type`, `receiverId`, `departmentId`, `conversationId`, `accuracyMeters`, `crc32`), `Deflater` compression (`CompressionUtil.kt`), `CRC32` verification (`Crc32Util.kt`), 64 KB bounded string guard. |
| **Protocol** | `i_tantra.proto` Sync | **Partially Implemented / Stale** | `app/src/main/proto/i_tantra.proto` defines tags 1..11 only; tags 12..15 (`receiverId`, `departmentId`, `conversationId`, `accuracyMeters`) and `PacketType` 5..8 (`SOS`, `LOCATION`, `CALL_SIGNAL`, `CALL_TRANSCRIPT`) are only in `PacketCodec.kt` / `PacketType.kt`. `protobuf` plugin is declared in `libs.versions.toml` but not applied in `app/build.gradle.kts`. |
| **Reliability** | Priority Queues & Retries | **Verified Implemented** | `ReliabilityEngine.kt` — `highPriorityQueue` (SOS/URGENT) preempts `normalPriorityQueue`; exponential backoff (500ms, 1000ms, 2000ms, 3000ms); `maxNormalAttempts=4`, `maxSosAttempts=8`; deduplication via `seenMessageIds`; RTT measurement on ACK. |
| **Reliability** | CRC NACK Handling | **Defective / Bug Observed** | `ReliabilityEngine.kt:203` checks `ex is org.coresense.itantra.protocol.CrcMismatchException`, whereas `CrcMismatchException.kt` is in package `org.coresense.itantra.core.protocol` (confirmed in original source). |
| **Database** | Room Persistence (`AppDatabase` v4) | **Verified Implemented** | `AppDatabase.kt` — 4 entities: `messages` (`MessageEntity`), `conversations` (`ConversationEntity`), `metric_samples` (`MetricSampleEntity`), `user_profiles` (`UserProfileEntity`). Migrations `1->2`, `1->3`, `2->3`, `3->4`. |
| **Identity & Auth** | Local Identity, Roles, Departments | **Verified Implemented (Local Only)** | `Role.kt` (`USER`, `DEPARTMENT`), `Department.kt` (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`), `IdentityRepository.kt` (`SharedPreferences` `"itantra_identity"`). |
| **Security** | Local Account Credentials | **Partially Implemented / Weak** | `IdentityRepository.saveAccount(password)` stores `user_password` in plaintext `SharedPreferences` (`itantra_identity`). No hashing, no JWT/session tokens, no server auth. |
| **Speech (STT)** | Silero VAD | **Verified Implemented** | `SileroVadDetector.kt` + `assets/silero_vad.onnx` (269,251 bytes) — ONNX Runtime inference on 32ms (512-sample @ 16kHz) frames with LSTM states. |
| **Speech (STT)** | Offline Neural STT (11 Languages) | **Verified Implemented (External Assets)** | `OfflineSttEngine.kt`, `LanguageModelRegistry.kt`, `EnglishSpeechNormalizer.kt`, `SentenceAssembler.kt`. Note: `en`, `hi`, `mr` models (~464 MB total) are bundled in `C:\Users\Narendra\Downloads\iTantra\app\src\main\assets\models\stt\`, omitted from `iTantra-source-code.zip` due to size. |
| **Speech (STT)** | On-Demand Model Download | **Partially Implemented (No Endpoints)** | `ModelDownloadManager.kt` implements SHA-256 + ONNX smoke-test download pipeline, but `LanguageDownloadConfig.kt` has `modelUrl = null` (`COMING_SOON`) for all non-bundled languages. |
| **Speech (TTS)** | Offline Android TTS | **Verified Implemented** | `OfflineAndroidTtsEngine.kt` — enforces `!voice.isNetworkConnectionRequired`, supports emergency `STREAM_ALARM` volume override and audio focus, `TtsScreen.kt` studio. |
| **Emergency** | SOS Hold & Alerting | **Verified Implemented** | `SosScreen.kt` (2s hold countdown), `MainViewModel.triggerSosEmergency`, `SosAlertManager.kt` (alarm ringtone, vibration, full-screen intent notification with Silence action, Haversine distance/bearing, offline TTS), `FacilityDirectory.kt` + `assets/facilities_directory.json` (10 Delhi-NCR sample facilities). |
| **Location** | Live GPS & Track Me | **Verified Implemented** | `GpsLocationProvider.kt` (FusedLocationProviderClient + LocationManager fallback, coordinate/freshness/accuracy guards), `TrackMeScreen.kt` (radar vector & peer directory). |
| **Calling** | Mesh Voice-to-Text Call | **Verified Implemented** | `DialScreen.kt` + `MainViewModel` (`CALL_SIGNAL` invite/accept/reject/busy/end + `CALL_TRANSCRIPT` live STT->TTS call loop), `Dial112Screen.kt`. |
| **UI & i18n** | Compose UI & 11-Language Localization | **Verified Implemented** | 16 screens (`Splash`, `Language`, `Login`, `SignUp`, `Radio`, `Dial`, `Dial112`, `Sos`, `TrackMe`, `Chats`, `Receiver`, `Settings`, `ManageLanguages`, `Tts`, `Performance`, `Demo`), 4 shared components, `AppLocalization.kt` (11 languages). |
| **Telemetry** | Hardware Metrics & Benchmarks | **Verified Implemented** | `MetricsCollector.kt` (`Debug.MemoryInfo`, `/proc/self/stat`, `ACTION_BATTERY_CHANGED`), `WerCalculator.kt`, `BenchmarkRunner.kt`, `assets/benchmarks/manifest.json` + 11 reference `.wav` files. |
| **Foreground Service** | Audio/Connected Device Service | **Verified Implemented** | `TransmissionService.kt` with `PARTIAL_WAKE_LOCK` and `microphone|connectedDevice` foreground service types. |
| **Web / Backend** | Web App, FastAPI, PostgreSQL, FCM | **Missing** | Original directory contains only static `index.html`, `dashboard.html`, and `vercel.json` (separate static showcase/Vercel config); no FastAPI backend, PostgreSQL schema, WebSocket server, or React web app exists. |
