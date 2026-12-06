# i-Tantra Hybrid Ecosystem — Vercel Deployment Recovery Report

**Workspace:** `C:\Users\Narendra\Downloads\iTantra-Hybrid`  
**GitHub Target:** `https://github.com/Narendra-104/i-Tantra.git` (`main`, latest pushed `f074d71`)  
**Current Live URL Inspected:** `https://itantraa-git-main-ng24.vercel.app/`  
**Approval Gate:** **No commits pushed and no deployments triggered** in this recovery preparation phase. Changes remain staged/local until you approve.

---

## 1. Root Cause of Deployment Failure (`FAIL` — Live State)

Empirical inspection of `https://itantraa-git-main-ng24.vercel.app/` paired with repository audit proves **three combined causes**:

1. **Stale / Unpromoted Build on Live URL (`FAIL`):**
   - `https://itantraa-git-main-ng24.vercel.app/` serves `/assets/index-Cs9jNawQ.js` (`450,311` bytes) and a `497`-byte `index.html` — the exact build fingerprint of commit `05eeff6` (prior to `3800cfd`, `c76b0ae`, and `f074d71`).
   - Either Vercel's GitHub webhook failed on `3800cfd` (whose `vercel.json` contained a slash-bearing lookahead regex that breaks `path-to-regexp` validation) and retained the previous `05eeff6` deployment, OR the Vercel project is linked to another repo/branch (`itantraa` project naming vs `i-Tantra`).
2. **Vercel Root Directory Likely Set to `web` (`FAIL`):**
   - Even though `05eeff6` had valid `/api/(.*) -> /api/index.py` rewrites in root `vercel.json`, `/api/v1/health`, `/api/v1/departments`, and `/api/v1/auth/me` ALL return Vercel's `HTTP 404 NOT_FOUND` on `https://itantraa-git-main-ng24.vercel.app/`. Setting Vercel **Root Directory = `web`** ignores root `vercel.json`, `api/index.py`, and `requirements.txt`.
3. **Preview URL Forces `X-Robots-Tag: noindex` (`FAIL` for Live SEO):**
   - Because `https://itantraa-git-main-ng24.vercel.app/` is a Git-branch preview URL (`*-git-main-*`), Vercel automatically injects `X-Robots-Tag: noindex`, capping Lighthouse SEO at `45/100` (`is-crawlable: 0`) regardless of HTML metadata.

---

## 2. Correct Vercel Configuration

| Setting | Target Value | Verification Status |
|---|---|---|
| **Root Directory** | `.` (Repository Root — **NOT** `web`) | **PASS (Verified in Config)** — required so Vercel sees root `vercel.json`, `api/index.py`, and `requirements.txt`. |
| **Framework Preset** | `Other` (uses root `vercel.json`) | **PASS** |
| **Build Command** | `cd web && npm install && npm run build` (defined in `vercel.json`) | **PASS** (`BUILD_EXIT=0` locally; runs `tsc -b && vite build && node scripts/generate-seo-dist.mjs`). |
| **Output Directory** | `web/dist` (defined in `vercel.json`) | **PASS** |
| **Node.js Version** | `20.x` or `22.x` / `24.x` (in Vercel Project Settings) | **NOT TESTED on Vercel (CLI token invalid)** |
| **Python Serverless Entrypoint** | `api/index.py` + root `requirements.txt` (includes `greenlet>=3.0.0,<4.0.0`) | **PASS locally (`TestClient(api.index.app)` -> `200 OK`)** |

---

## 3. Required Manual Vercel Dashboard Settings

Because `vercel` CLI authentication on this machine is invalid (`Error: The specified token is not valid`, **BLOCKED** for automated inspection/config changes), verify these in **Vercel Dashboard → Project (`itantraa` / new `i-Tantra` project) → Settings**:

1. **Settings → Git → Connected Git Repository:**
   - Confirm connected repo is **`Narendra-104/i-Tantra`** and Production Branch is **`main`** (NOT `Narendra-104/iTantraa`).
2. **Settings → Build and Deployment → Root Directory:**
   - Clear `web` if set; leave **empty / `.` (repository root)** (enable *"Include source files outside of the Root Directory"* if applicable).
3. **Deployments Tab:**
   - Inspect failed deployment logs for `3800cfd` / `c76b0ae` / `f074d71`. Once approved changes are pushed, ensure the latest `main` commit reaches **Ready** status cleanly.
4. **Settings → Domains:**
   - Audit the **Primary Production Domain** (not `*-git-main-*` preview alias) so Vercel does not attach `X-Robots-Tag: noindex`.
5. **Settings → Environment Variables (Production + Preview):**
   - `APP_ENV=production`
   - `JWT_SECRET_KEY` *(strong >= 64-char random secret)*
   - `DATABASE_URL` *(managed PostgreSQL connection string — see Section 5)*
   - `CORS_ORIGINS` *(comma-separated Vercel URLs)*
   - `COOKIE_SECURE=true`
   - `COOKIE_SAMESITE=none` *(required if backend is hosted on a separate origin from Vercel; use `lax` if same-origin)*
   - `VITE_API_BASE_URL` *(set to `https://<persistent-backend-domain>/api/v1` when using Option A below; omit / `/api/v1` only for stateless HTTP on Vercel)*
   - `VITE_WS_BASE_URL` *(set to `wss://<persistent-backend-domain>/api/v1/ws`)*
   - `VITE_SITE_URL` *(optional override; Vercel also sets `VERCEL_PROJECT_PRODUCTION_URL` automatically)*

---

## 4. Backend Hosting Requirements (WebSocket Architecture)

| Requirement | Vercel Python Serverless (`api/index.py`) | Separate Persistent ASGI Host (`backend/Dockerfile`) |
|---|---|---|
| Stateless REST (`/api/v1/health`, `/departments`, `/auth/*`, `/messages`, `/sos`, `/sync/*`, `/location`) | **PASS** (works once Root Directory = `.`) | **PASS** |
| **Persistent WebSockets (`/api/v1/ws`)** | **FAIL / UNSUPPORTED** — Vercel Serverless Functions are ephemeral HTTP request/response workers and cannot hold persistent WebSocket connections (`ConnectionManager`). | **PASS** — Required for real-time Android↔Android, Android↔Web, Web↔Web messaging, SOS push, and ACK/NACK without polling. |

### Recommended Production Hosting Architecture
- **Frontend (`web/`):** Deploy on **Vercel** (`web/dist`, global CDN, HSTS, security headers, prerendered SEO HTML).
- **Real-Time Backend + WebSockets (`backend/`):** Deploy `backend/Dockerfile` (`CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]`) on a persistent ASGI platform supporting TLS WebSockets (`wss://`): **Render**, **Railway**, **Fly.io**, **Google Cloud Run** (with session affinity/HTTP2+WS), or a Docker VM.
- **Cross-Origin Frontend ↔ Backend Wiring:** Set `VITE_API_BASE_URL=https://<your-backend-host>/api/v1` and `VITE_WS_BASE_URL=wss://<your-backend-host>/api/v1/ws` in Vercel Environment Variables (`wsClient.ts` automatically maps `https://` -> `wss://`), and set `COOKIE_SECURE=true` + `COOKIE_SAMESITE=none` + `CORS_ORIGINS` on the backend.

---

## 5. Database Requirements (PostgreSQL Verification)

- **Live PostgreSQL Status:** **NOT VERIFIED / FAIL ON CURRENT LIVE URL** (live `/api/v1/health` returned `404`).
- **SQLite Rejection in Production:** SQLite (`sqlite+aiosqlite:////tmp/itantra_hybrid.db`) on Vercel `/tmp` is ephemeral and resets across serverless cold starts — **NOT acceptable for production persistence**.
- **Hosted PostgreSQL Compatibility Fixed Locally:**
  - Inspected `backend/app/config.py` and `backend/migrations/env.py` and found **two real blockers** for managed PostgreSQL (Neon, Supabase, Render Postgres, Vercel Postgres, Railway):
    1. `backend/migrations/env.py` read `get_settings().database_url` instead of `get_settings().normalized_database_url`, causing `alembic upgrade head` in `backend/Dockerfile` to fail on `postgres://` / `postgresql://` URLs missing `+asyncpg`.
    2. `normalize_database_url()` in `backend/app/config.py` did not translate `?sslmode=require` (or strip `channel_binding=require`), which causes `asyncpg` to fail with `TypeError: connect() got an unexpected keyword argument 'sslmode'`.
  - Both issues were fixed locally and verified by `test_normalize_database_url_maps_postgres_and_sslmode` (**PASS**).
- **Recommended DB Setup:** Provision managed PostgreSQL (Neon / Supabase / Render Postgres), run `alembic upgrade head`, and set `DATABASE_URL` in both backend and (if keeping serverless REST fallback) Vercel env vars.

---

## 6. Security Configuration

| Security Control | Local / Config Status | Live `itantraa-git-main-ng24.vercel.app` Status |
|---|---|---|
| HTTPS + HSTS | **PASS** | **PASS** (`max-age=63072000; includeSubDomains; preload`) |
| `Content-Security-Policy` (CSP) | **PASS (Added locally to `vercel.json` & `web/vercel.json`)** | **FAIL** (absent on stale `05eeff6` deploy) |
| `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | **PASS** (FastAPI `SecurityHeadersMiddleware` + `vercel.json` + `web/vercel.json`) | **FAIL** (absent on stale `05eeff6` deploy) |
| CORS Restrictions | **PASS** (`main.py` explicit allow-origins + `https://*.vercel.app` regex) | **FAIL** (`OPTIONS /api/v1/health` returned `404`) |
| Auth / JWT / Reuse Revocation / Argon2id | **PASS** (`pytest` 13/13) | **BLOCKED** (`/api/v1/auth/me` returned `404`) |
| Zero Secrets in Frontend Bundle | **PASS** (`apiClient.ts` reads only public `VITE_*` env vars) | **PASS** |

---

## 7. SEO Corrections

- **Local Verified Configuration (`c76b0ae` + updated `vercel.json`):** **PASS** (Chrome Lighthouse SEO **`100/100`** Mobile & Desktop on `/overview` and `/language`).
- **Assets Included:** Unique per-route `<title>` & `<meta name="description">`, dynamic `<link rel="canonical">`, `noindex, nofollow` on private authenticated routes, prerendered `dist/{language,overview,login,register}/index.html`, `og-image.png` (`1200x630`), `favicon.svg`, `manifest.webmanifest`, `llms.txt`, `robots.txt`, and `dist/sitemap.xml` (auto-emitted from `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` / `VITE_SITE_URL` during build).
- **Preview vs. Production Note:** Even with `c76b0ae` deployed, **preview** URLs (`*-git-main-*.vercel.app`) receive Vercel's automatic `X-Robots-Tag: noindex`. Live `100/100` SEO crawlability must be verified on the **Primary Production URL** rather than the `-git-main-` preview URL.

---

## 8. Unpushed Local Changes Prepared in This Recovery Audit

The following files were modified locally in `C:\Users\Narendra\Downloads\iTantra-Hybrid` and verified with local tests (**not committed/pushed yet awaiting your approval**):

| File | Change Purpose | Verification |
|---|---|---|
| `backend/app/config.py` | Map `sslmode=require` -> `ssl=require` and strip `channel_binding` in `normalize_database_url` for hosted PostgreSQL + `asyncpg` | **PASS** (`pytest` 13/13) |
| `backend/migrations/env.py` | Use `get_settings().normalized_database_url` so `alembic upgrade head` works with hosted `postgres://` / `postgresql://` strings | **PASS** (`ruff` 0 errors) |
| `vercel.json` | Added `Content-Security-Policy` header for `/(.*)` | **PASS** (`pytest` SEO/config check) |
| `web/vercel.json` | Added `Content-Security-Policy` header for `/(.*)` | **PASS** (`pytest` SEO/config check) |
| `backend/tests/test_seo_assets.py` | Added `test_normalize_database_url_maps_postgres_and_sslmode` | **PASS** (`13/13` pytest) |
| `LIVE_PRODUCTION_VERIFICATION_REPORT.md` | Live probe findings from prior verification step | Created |
| `VERCEL_DEPLOYMENT_RECOVERY_REPORT.md` | This recovery audit & action plan | Created |

*(All automated suites re-ran cleanly after these edits: `ruff` `RUFF_EXIT=0`, `pytest` **13/13** `PYTEST_EXIT=0`, `tsc` `TSC_EXIT=0`, `vitest` **16/16** `VITEST_EXIT=0`, `npm run build` `BUILD_EXIT=0`.)*

---

## 9. Exact Deployment Instructions (Once Approved)

1. **Approve git push of the recovery commit** (`backend/app/config.py`, `backend/migrations/env.py`, `vercel.json`, `web/vercel.json`, `backend/tests/test_seo_assets.py`) to `https://github.com/Narendra-104/i-Tantra.git` (`main`).
2. **Provision PostgreSQL + Persistent Backend (for WebSockets):**
   - Create a managed PostgreSQL database (Neon / Supabase / Render Postgres).
   - Deploy `backend/` using `backend/Dockerfile` on Render / Railway / Fly.io with `APP_ENV=production`, `DATABASE_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`.
   - Confirm `https://<backend-host>/api/v1/health` returns `"database_dialect": "postgresql"` and `"database": "connected"`, and verify `wss://<backend-host>/api/v1/ws` accepts authenticated connections.
3. **Configure Vercel Dashboard (`i-Tantra` project):**
   - Confirm Git Repo = `Narendra-104/i-Tantra` (`main`) and Root Directory = `.` (repository root).
   - Set `VITE_API_BASE_URL=https://<backend-host>/api/v1` and `VITE_WS_BASE_URL=wss://<backend-host>/api/v1/ws` (and optionally `DATABASE_URL` + `JWT_SECRET_KEY` if keeping serverless REST).
   - Trigger deployment (or re-run build on `main`) and inspect build logs.
4. **Verify Primary Production Domain:**
   - Confirm `robots.txt`, `sitemap.xml`, `llms.txt`, `favicon.svg`, `manifest.webmanifest`, `og-image.png`, and custom security headers + CSP return HTTP `200` with exact `Content-Type`.
   - Re-run PageSpeed Insights against the **Primary Production Domain** (not `*-git-main-*`).

---

## 10. Remaining Manual Actions (Blocked Without User Credentials / Hardware)

- **BLOCKED:** Updating Vercel Dashboard Root Directory, Git repo linkage, and Environment Variables (no valid Vercel CLI token).
- **BLOCKED:** Provisioning managed PostgreSQL + persistent ASGI host for `wss://` WebSockets (requires hosting account credentials).
- **NOT TESTED:** Post-recovery live HTTPS + PostgreSQL + `wss://` cross-device communication & live PageSpeed Insights verification.
