# Existing Feature Regression Report — i-Tantra Hybrid (`i-Tantra-Hybrid.apk`)

**Date:** 2026-12-06  
**Original Reference (Untouched):** `C:\Users\Narendra\Downloads\iTantra\iTantra-v29.apk` (`451,681,813` bytes)  
**New Hybrid Build:** `C:\Users\Narendra\Downloads\iTantra-Hybrid\i-Tantra-Hybrid.apk` (`453,204,506` bytes)

---

## 1. Preserved Android Unit Test Suites (`21` Suites, `198/198` Passed, `0` Failed, `0` Skipped)
Executed via `.\gradlew.bat testDebugUnitTest --no-daemon`:
- `ChatEndToEndTest`, `TopQuestionsTest` (chat & Room conversation persistence)
- `DepartmentReceiverReplyTest`, `DepartmentRoutingRegressionTest` (6-department routing & isolation)
- `DialCallTest` (call signaling & live call transcripts)
- `HaversineTest`, `TrackMeTest` (GPS validation, staleness, accuracy, distance/bearing)
- `PerformanceMetricsTest`, `WerCalculatorTest` (WER, RTF, compression ratio)
- `NotificationRoutingTest` (deduplication & title formatting)
- `UserProfileTest` (profile entities, migrations, localization)
- `PacketCodecTest`, `PacketSecurityValidationTest` (binary protobuf wire codec, Deflate, CRC32, bounds)
- `ReliabilityEngineTest` (priority queues, exponential backoff, ACK/NACK, deduplication)
- `SentenceAssemblerTest` (Indic punctuation & sentence splitting)
- `SosRoutingTest` (24 SOS routing & alarm deduplication tests)
- `EnglishSpeechNormalizerTest`, `MarathiSttTest`, `OfflineSttEngineTest`, `OfflineTtsTest`
- `HybridMessageContractTest` (2 new tests verifying `Packet` ↔ `HybridMessageEnvelope` round-trip & coordinate validation)

## 2. Verified APK Bundled Assets (`verify_apk_and_tests.py`)
- `assets/models/stt/en/model.onnx` (`121,954,282` bytes) & `tokens.txt` (`77` bytes)
- `assets/models/stt/hi/model.onnx` (`241,482,975` bytes) & `tokens.txt` (`343` bytes)
- `assets/models/stt/mr/model.onnx` (`123,128,563` bytes) & `tokens.txt` (`333` bytes)

## 3. Fixes Applied Only in `iTantra-Hybrid`
- `ReliabilityEngine.kt:203`: fixed `org.coresense.itantra.protocol.CrcMismatchException` → `org.coresense.itantra.core.protocol.CrcMismatchException`.
- `MarathiSttTest.kt:11`: added missing `import org.coresense.itantra.backend.speech.ModelStatus`.
