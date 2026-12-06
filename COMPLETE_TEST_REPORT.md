# i-Tantra Hybrid Ecosystem — Complete Automated Test Report

All automated checks below were executed freshly after final code edits inside `C:\Users\Narendra\Downloads\iTantra-Hybrid`:

| Suite | Command | Passed | Failed | Skipped | Blocked / Scope Notes |
|---|---|---:|---:|---:|---|
| **Backend Lint** | `ruff check app tests migrations` (`backend/`) | All checks passed | 0 | 0 | Clean exit `0` (`RUFF_EXIT=0`) |
| **Backend Tests (`pytest`)** | `python -m pytest -v` (`backend/`) | **13** | **0** | **0** | Auth, RBAC, `429` rate limit, token reuse revocation, batched concurrency/N+1, SQLi/IDOR, AI payload validation, DB URL SSL mapping, SEO prerender, SOS/GPS, WebSockets (`5.06s`) |
| **Database Migration** | `python -m alembic upgrade head` (temp SQLite scratch DB) | **2 revisions** (`0001`, `0002`) | **0** | **0** | `ALEMBIC_EXIT=0` |
| **Cross-Platform E2E** | `python tests\integration\test_cross_platform_e2e.py` | **1 full suite** | **0** | **0** | FastAPI + SQLite + WebSocket A↔A, A↔W, SOS dispatch, 10-msg offline sync push (`E2E_EXIT=0`) |
| **Web TypeScript** | `npx tsc --noEmit ; npx tsc -b` (`web/`) | Passed | 0 | 0 | `TSC_EXIT=0` |
| **Web Unit, SEO & `axe-core`** | `npm test` (`vitest run` in `web/`) | **17** | **0** | **0** | Language/Login/Register/Layout/Settings/Audio/Dial/SOS/Track Me/Chats/Badges, PBKDF2 offline login, disconnected WS safety, per-route SEO/`noindex`, `axe-core` WCAG (`3.29s`) |
| **Web Production Build** | `npm run build` (`tsc -b && vite build && node scripts/generate-seo-dist.mjs`) | Passed | 0 | 0 | `1618` modules, `367.51 kB` entry JS, `4` prerendered HTML routes (`BUILD_EXIT=0`) |
| **Android Unit & Integration** | `.\gradlew.bat testDebugUnitTest --no-daemon --console=plain` | **198** | **0** | **0** | `21` XML suites under Robolectric/JVM (`GRADLE_EXIT=0`, `13s`) |

---

## Live vs. Hardware Verification Gaps
- **Live PostgreSQL & Production WebSocket:** **NOT TESTED / BLOCKED** against live Vercel (`itantraa-git-main-ng24.vercel.app`) because `/api/v1/*` and `wss://.../api/v1/ws` return `404` on the unupdated deployment (`LIVE_PRODUCTION_VERIFICATION_REPORT.md`).
- **Physical Radio / Sensor Matrix:** Real Bluetooth RFCOMM, BLE GATT, Wi-Fi Direct P2P, and outdoor GPS hardware tests require physical devices (`PHYSICAL_DEVICE_TEST_PLAN.md`).
