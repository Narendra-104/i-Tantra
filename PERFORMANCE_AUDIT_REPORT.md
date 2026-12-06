# i-Tantra Hybrid Ecosystem — Performance & Efficiency Audit Report

## 1. Bottlenecks Identified & Eliminated

1. **Backend Database N+1 Queries (`messaging_service.py`, `messages.py`, `sos.py`, `synchronization.py`):**
   - **Before:** Serializing $N$ messages executed $3N$ queries (sender lookup + delivered count + read count per message), and serializing $N$ alerts ran $N$ sender lookups.
   - **Fix:** Implemented batched `IN (...)` + `GROUP BY` loaders `to_message_responses` and `to_sos_responses` (`O(1)` query count per list response), and added Alembic migration `0002_add_message_indexes.py` (`idx_messages_conv_time`, `idx_messages_dept_time`).
2. **Web Entry JavaScript Payload (`web/src/App.tsx`):**
   - **Before:** Single synchronous entry bundle (`451.76 kB`, `130.66 kB` gzip) loaded all 17 page modules upfront.
   - **Fix:** Split 12 protected responder routes with `React.lazy(...)` + `<Suspense>`, reducing initial entry bundle to **`367.51 kB` (`112.18 kB` gzip)** (`-18.6%`).
3. **Radar Canvas Loop Churn (`web/src/pages/LocationPage.tsx`):**
   - **Fix:** Wrapped `peerLocations` (with `alertNodes`) in `useMemo` so unrelated renders do not restart the `requestAnimationFrame` canvas loop.
4. **Rate-Limiter Memory Growth (`backend/app/core/rate_limit.py`):**
   - **Fix:** Added `_prune_stale_buckets` across `_hits` and `_auth_hits` whenever tracked IP entries exceed `1024`.

---

## 2. Reproducible Measured Benchmarks

| Metric | Measured Result | Scope & Command |
|---|---|---|
| Health Endpoint Latency | `5.90 ms` | `python tests/integration/test_cross_platform_e2e.py` |
| Argon2id Registration Latency | `91.63 ms` | `test_cross_platform_e2e.py` |
| WebSocket Android→Android RTT | `44.08 ms` | `test_cross_platform_e2e.py` |
| WebSocket Android→Web RTT | `27.38 ms` | `test_cross_platform_e2e.py` |
| SOS Persistence + Dispatch | `62.89 ms` | `test_cross_platform_e2e.py` |
| Sync Push (10 Offline Messages) | `245.89 ms` | `test_cross_platform_e2e.py` |
| 6-User Concurrent Burst + 20-Message Batch Sync Pull | `< 5000 ms` threshold (**PASS**) | `test_concurrent_users_department_isolation_and_batch_efficiency` |
| Chrome Lighthouse Performance (Local `vite preview` + Live Vercel) | **100 / 100** (Mobile & Desktop) | Headless Chrome Lighthouse |

---

## 3. Remaining Measurements Requiring Physical Hardware / Live Infrastructure
- Android device battery drain / heap profiling under multi-hour Silero VAD + Bluetooth/Wi-Fi Direct operation (**NOT TESTED — requires physical Android devices**).
- Hosted PostgreSQL connection-pool saturation & multi-worker Redis pub/sub benchmark under production traffic (**NOT TESTED — live backend unmounted**).
