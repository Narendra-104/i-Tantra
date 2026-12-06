# Feature Preservation Report — iTantra to iTantra Hybrid

**Policy:** Zero regressions to existing offline Android capabilities. The original project (`C:\Users\Narendra\Downloads\iTantra`) and `iTantra-v29.apk` remain untouched. All adaptations occur exclusively in `iTantra-Hybrid`.

---

## 1. Preserved Components & Guarantees

| Existing Feature | Source Location | Preservation Strategy in `iTantra-Hybrid` |
|---|---|---|
| **UI, Theme & Navigation** | `MainActivity.kt`, `frontend/theme/*`, `frontend/screens/*`, `frontend/components/*` | Preserve all 5 bottom tabs (`Audio`, `Dial`, `SOS`, `Track Me`, `Chats`), Splash -> Language -> Login -> SignUp -> Home flow, profile dropdown menu, dialogs, and dark tactical neon-green theme. Extend `SettingsScreen` / `ChatsScreen` / `LoginScreen` / `SignUpScreen` additively only (e.g., adding Internet transport option and optional cloud auth sync). |
| **11-Language i18n** | `frontend/i18n/AppLocalization.kt` | Copy unchanged; add only additive UI strings for Internet/hybrid status if needed with default fallback values. |
| **Bluetooth RFCOMM** | `backend/communication/BluetoothTransport.kt` | Copy unchanged; wrap via `CommunicationManager` as `TransportType.BLUETOOTH_RFCOMM`. Works with zero internet. |
| **Wi-Fi Direct (P2P)** | `backend/communication/WifiDirectTransport.kt` | Copy unchanged; wrap via `CommunicationManager` as `TransportType.WIFI_DIRECT`. Works with zero internet. |
| **LAN / Hotspot UDP** | `backend/communication/LanUdpTransport.kt` | Copy unchanged; wrap via `CommunicationManager` as `TransportType.LAN_UDP`. Works with zero internet. |
| **Binary Packet Protocol** | `core/protocol/Packet.kt`, `PacketCodec.kt`, `CompressionUtil.kt`, `Crc32Util.kt`, `Language.kt`, `PacketPriority.kt`, `PacketType.kt` | Preserve binary wire format tags 1..15, Deflate framing, and CRC32 verbatim so `iTantra-Hybrid` remains wire-compatible on local mesh links. |
| **Reliability Engine** | `core/reliability/ReliabilityEngine.kt`, `DeliveryState.kt` | Preserve priority queuing, exponential backoff, deduplication, and ACK/NACK/RTT tracking for local transports. Fix the package typo on line 203 (`org.coresense.itantra.core.protocol.CrcMismatchException`) and document it. |
| **Room Database** | `data/database/AppDatabase.kt`, `*Entity.kt` | Preserve existing tables (`messages`, `conversations`, `metric_samples`, `user_profiles`) and migrations `1->2`, `1->3`, `2->3`, `3->4`. Add additive Room migration `4->5` for hybrid sync metadata (`uuid`, `idempotencyKey`, `syncStatus`, `transportType`, `pending_queue`). |
| **SOS & Emergency** | `SosScreen.kt`, `SosAlertManager.kt`, `FacilityDirectory.kt`, `Haversine.kt`, `facilities_directory.json` | Preserve 2-second SOS hold, alarm volume override, full-screen intent notification, Silence action, Haversine distance/bearing, and offline facilities directory. Add parallel Internet/WebSocket SOS dispatch when Internet transport is active/available. |
| **Department Routing & Roles** | `core/identity/Role.kt`, `Department.kt`, `ReceiverScreen.kt`, `MainViewModel.kt` | Preserve `USER` and `DEPARTMENT` roles and the 6 departments (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`) with strict department isolation rules. |
| **GPS & Track Me** | `GpsLocationProvider.kt`, `TrackMeScreen.kt` | Preserve hardware GPS + FusedLocationProviderClient acquisition, freshness/accuracy validation, radar UI, and peer directory. Add authorized backend location sharing when online. |
| **Offline STT, VAD & TTS** | `audio/*`, `backend/speech/*`, `TtsScreen.kt`, `ManageLanguagesScreen.kt`, `silero_vad.onnx` | Preserve `AudioRecorder`, `TransmissionService`, `SileroVadDetector`, `OfflineSttEngine`, `OfflineAndroidTtsEngine`, `SentenceAssembler`, `EnglishSpeechNormalizer`, and `LanguageModelRegistry` unchanged. |
| **Metrics & Benchmarks** | `core/metrics/*`, `PerformanceScreen.kt`, `DemoScreen.kt`, `assets/benchmarks/*` | Preserve hardware-measured `MetricsCollector`, `WerCalculator`, `BenchmarkRunner`, and `DemoScreen` isolation. |

---

## 2. Minimal-Change Principle for Existing Files

Any modification to an existing copied Android file in `iTantra-Hybrid` must:
1. Be strictly additive or fix a verified defect (`ReliabilityEngine.kt:203`).
2. Never remove existing local-first execution paths when Internet is unavailable.
3. Document file path, reason, and diff summary in `documentation/development_progress.md`.
