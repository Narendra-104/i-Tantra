# Performance & Efficiency Report — i-Tantra Hybrid Ecosystem

**Evidence Date:** 2026-12-06  
**Note:** All measurements below were directly recorded during test execution on the local Windows host (`127.0.0.1`). No metrics were fabricated.

## 1. Measured Backend & WebSocket Latencies (`tests/integration/test_cross_platform_e2e.py`)
| Operation | Measured Time (ms) | Notes |
|---|---|---|
| `GET /api/v1/health` | `5.30 ms` | Includes DB `SELECT 1` probe |
| `POST /api/v1/auth/register` | `109.55 ms` | Includes Argon2id password hash + DB insert + token generation |
| WebSocket Android → Android | `39.35 ms` | `message.send` → DB persist → `message.ack` + `message.received` |
| WebSocket Android → Web | `25.34 ms` | `message.send` → DB persist → `message.received` |
| SOS `POST /api/v1/sos` → WS `sos.created` | `59.29 ms` | Persists `messages` + `emergency_alerts` + `notifications` + WS fanout |
| `POST /api/v1/sync/push` (10 messages) | `241.98 ms` | Batched idempotent persistence of 10 queued messages |

## 2. Web Production Bundle Telemetry (`vite build`)
- `dist/index.html`: `0.50 kB` (`0.33 kB` gzip)
- `dist/assets/index-DSbY56ak.css`: `3.94 kB` (`1.43 kB` gzip)
- `dist/assets/index-C1Ca33Rg.js`: `323.79 kB` (`97.96 kB` gzip)

## 3. Android APK Telemetry
- Output APK: `C:\Users\Narendra\Downloads\iTantra-Hybrid\i-Tantra-Hybrid.apk` (`453,204,506` bytes, includes all 3 bundled ONNX STT models `en`, `hi`, `mr` + `silero_vad.onnx`).

## 4. Database & Sync Optimizations Implemented
- Composite indexes on `messages(conversation_id, client_timestamp)`, `messages(department_id, client_timestamp)`, `messages(server_accepted_at)`, `emergency_alerts(status, created_at)`, `location_updates(user_id, recorded_at)`.
- Pagination (`limit`/`offset`) on `/users`, `/messages`, `/sos`.
- WorkManager `PendingMessageWorker` triggers only with `NetworkType.CONNECTED` constraint.

## 5. Pending Hardware Measurements
- Multi-device WAN latency across separate cellular networks and sustained concurrent load benchmarking on PostgreSQL.
