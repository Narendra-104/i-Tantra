# Existing Architecture Audit — iTantra

**Audit Date:** 2026-12-06  
**Package:** `org.coresense.itantra` | **Min SDK:** 26 | **Target/Compile SDK:** 35 | **Version:** `29.0.0` (`versionCode = 29`)  
**Tech Stack:** Kotlin `2.0.21`, AGP `8.7.3`, Jetpack Compose BOM `2024.10.01`, Material 3, Room `2.6.1` (KSP), ONNX Runtime `1.19.2`, Google Play Services Location `21.3.0`.

---

## 1. Current Layered Architecture

```
MainActivity (Navigation: AppState + MainAppScaffold + NavigationTab)
  └── MainViewModel (2,142 lines — God ViewModel owning UI state, STT/TTS, GPS, Calls, Routing, DB, Transports)
        ├── frontend/screens/* (16 Compose screens) & frontend/components/* (4 components) & i18n/AppLocalization.kt
        ├── core/
        │     ├── identity/ (Role, Department, UserIdentity)
        │     ├── protocol/ (Packet, PacketCodec, PacketType, PacketPriority, Language, CompressionUtil, Crc32Util, CrcMismatchException)
        │     ├── reliability/ (ReliabilityEngine, DeliveryState)
        │     └── metrics/ (MetricsCollector, WerCalculator, BenchmarkRunner)
        ├── backend/
        │     ├── communication/ (LinkTransport, PeerDevice, BluetoothTransport, WifiDirectTransport, LanUdpTransport)
        │     ├── emergency/ (SosAlertManager, FacilityDirectory, Haversine)
        │     ├── location/ (GpsLocationProvider)
        │     └── speech/ (SileroVadDetector, OfflineSttEngine, OfflineAndroidTtsEngine, LanguageModelRegistry, ModelDownloadManager, SentenceAssembler, EnglishSpeechNormalizer)
        ├── data/
        │     ├── database/ (AppDatabase v4, MessageEntity/Dao, ConversationEntity/Dao, UserProfileEntity/Dao, MetricSampleEntity/Dao)
        │     ├── model/ (AppNotification, NotificationCategory)
        │     └── repository/ (IdentityRepository, MessageRepository, MetricRepository)
        └── audio/ (AudioConfig, AudioRecorder, TransmissionService)
```

---

## 2. Detailed Architectural & Configuration Findings

### 2.1 Transport & Reliability Coupling
- `MainViewModel` holds a single `activeTransport: LinkTransport` at any time (`BLUETOOTH_RFCOMM`, `WIFI_DIRECT`, or `LAN_UDP`). Switching transports via `setTransport()` disconnects the old transport, closes `reliabilityEngine`, and instantiates a new `ReliabilityEngine(activeTransport, viewModelScope, callsign.value)`.
- **Consequence for Hybrid:** Adding `InternetTransport` cannot simply replace `activeTransport` in a mutually exclusive way without dropping local mesh listening or breaking offline-to-online background synchronization. A central `CommunicationManager` is needed so local mesh transports and Internet transport can coexist, with explicit manual selection and safe recipient-verified routing.
- **Confirmed Defect in `ReliabilityEngine.kt`:** Line 203 references `org.coresense.itantra.protocol.CrcMismatchException`, while `CrcMismatchException.kt` declares `package org.coresense.itantra.core.protocol`. This breaks Kotlin compilation unless fixed (and must be verified in baseline test execution).

### 2.2 Packet Identity & Cross-Platform Limits
- `Packet.msgId` is a 64-bit `Long` generated via `(System.currentTimeMillis() shl 16) or (UUID.randomUUID().hashCode().toLong() and 0xFFFFL)`.
- For binary mesh packets (`Bluetooth`, `Wi-Fi Direct`, `LAN UDP`), keeping `msgId: Long` preserves wire compatibility (~40–80 bytes).
- For Internet/PostgreSQL/Web communication, a `UUID` (`message_id`) + `idempotency_key` + `protocol_version` is required, mapped bi-directionally to `legacy_msg_id` (`Long`) in Room and the backend.

### 2.3 `MainViewModel` Monolith Risk
- `MainViewModel.kt` is **2,142 lines** long and directly coordinates audio capture, VAD, STT, TTS, call signaling, SOS countdown, Track-Me loops, Room persistence, transport lifecycle, packet routing, and benchmarks.
- All new Internet, authentication, WebSocket, FCM, network monitoring, and sync logic MUST live in dedicated managers/repositories/workers rather than expanding `MainViewModel`.

### 2.4 Database & Persistence Audit
- Room `AppDatabase` is at version 4 with `exportSchema = false`.
- `MessageEntity` uses `msgId: Long` as `@PrimaryKey`, stores `deliveryState` as a plain `String` (`QUEUED`, `SENDING`, `SENT`, `DELIVERED`, `FAILED`), and has no columns for `uuid`, `idempotencyKey`, `syncStatus`, `transportUsed`, `serverMessageId`, or `readAt`.
- `UserProfileEntity` stores local PII (`aadhar`, `email`, `mobileNumber`, `address`, `birthDate`, `bloodGroup`, `gender`).
- `IdentityRepository` stores `user_password` in plaintext `SharedPreferences` (`itantra_identity`) and generates a random local `userId` (`UUID`) and `deviceId` (`IT-<12 hex>`).

### 2.5 Manifest, Build, & Assets Audit
- **Manifest vs README discrepancy:** `README.md` states `INTERNET` permission is removed, but `AndroidManifest.xml` line 6 already declares `<uses-permission android:name="android.permission.INTERNET" />` (required for `LanUdpTransport` and `WifiDirectTransport` sockets).
- **Release Signing:** `app/build.gradle.kts` signs `release` builds with `signingConfigs.getByName("debug")` and sets `lint { abortOnError = false; checkReleaseBuilds = false }`.
- **Hardcoded output APK name & copy task:** `output?.outputFileName = "iTantra-v29.apk"` and `copyApkToWorkspace` copies to a hardcoded path. In `iTantra-Hybrid`, the output APK name MUST be distinct (e.g., `iTantra-Hybrid-v1.apk`) so `iTantra-v29.apk` is never overwritten.
- **Bundled Assets:** `C:\Users\Narendra\Downloads\iTantra\app\src\main\assets\models\stt\` contains `en` (~116 MB), `hi` (~230 MB), and `mr` (~117 MB) ONNX models (~464 MB total). These are absent from `iTantra-source-code.zip` and must be copied from the original `assets/models/stt/` into `iTantra-Hybrid/android-app/app/src/main/assets/` (read-only copy) if full bundled STT parity is desired in the built APK.
- **Proto discrepancy:** `app/src/main/proto/i_tantra.proto` is out of sync with `PacketCodec.kt` (missing fields 12–15 and `PacketType` 5–8).

### 2.6 Security Audit of Original Code
- Plaintext password storage in `SharedPreferences` (`IdentityRepository.kt`).
- No transport-layer authentication or encryption on `BluetoothTransport`, `WifiDirectTransport`, or `LanUdpTransport` (local mesh trust model).
- `ContextCompat.RECEIVER_EXPORTED` on `WifiDirectTransport` broadcast receiver (necessary for system `WifiP2pManager` broadcasts on Android 13+).
- `PacketCodec` enforces `MAX_STRING_FIELD_BYTES = 65536` and coordinate bounds `[-90, 90]` / `[-180, 180]`, plus `CRC32`.
- `allowBackup="false"` is properly configured in `AndroidManifest.xml`.
