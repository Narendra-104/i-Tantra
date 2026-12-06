# i-Tantra Hybrid Ecosystem — Production Deployment Checklist

Execute this checklist in order once you approve deployment. Do **not** alter `C:\Users\Narendra\Downloads\iTantra`, `iTantra-v29.apk`, `iTantraa.git`, or `https://itantra-ten.vercel.app/`.

---

## Stage 1 — Pre-Flight Git & Local Verification (`PASS`)
- [x] Verify working directory is `C:\Users\Narendra\Downloads\iTantra-Hybrid` on branch `main`.
- [x] Verify `origin` is `https://github.com/Narendra-104/i-Tantra.git`.
- [x] Confirm latest commit `f372830117b229e06a422c2ff770baf1cdea377a` is pushed cleanly.
- [x] Confirm all local suites pass (`ruff`, `pytest` 13/13, `alembic upgrade head`, Cross-Platform E2E, `tsc`, `vitest` 17/17, `vite build`, Android `198/198`).

## Stage 2 — Managed PostgreSQL Setup *(External Account Required)*
- [ ] Provision managed PostgreSQL 15/16 (Neon, Supabase, Render Postgres, or RDS) with TLS enabled.
- [ ] Enable automated daily backups + Point-In-Time Recovery (PITR).
- [ ] Copy PostgreSQL connection string into persistent backend `DATABASE_URL`.
- [ ] Run schema migration cleanly (`alembic upgrade head` — automated in `backend/Dockerfile` startup or run once manually).
- [ ] Verify tables (`13` tables) and composite message indexes (`idx_messages_conv_time`, `idx_messages_dept_time`) exist in PostgreSQL.

## Stage 3 — Persistent ASGI Backend + WebSocket Host *(External Account Required)*
- [ ] Deploy `backend/` using `backend/Dockerfile` (`uvicorn app.main:app --host 0.0.0.0 --port 8000`) on Render / Railway / Fly.io / Docker VM (using 1 worker unless `REDIS_URL` is attached).
- [ ] Set all required production environment variables from `PRODUCTION_ENVIRONMENT_VARIABLES.md` (with `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`, strong `JWT_SECRET_KEY`, `CORS_ORIGINS`).
- [ ] Confirm `GET https://<backend-host>/api/v1/health` returns `HTTP 200` with `"database": "connected"` and `"database_dialect": "postgresql"`.
- [ ] Confirm `GET https://<backend-host>/api/v1/departments` returns all 6 departments (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`).
- [ ] Confirm authenticated `wss://<backend-host>/api/v1/ws?token=<jwt>` completes handshake and responds to `ping` with `pong`.

## Stage 4 — Vercel Frontend Configuration & Deploy *(Manual Dashboard Approval Required)*
- [ ] Open Vercel Dashboard for the new `i-Tantra` project (not `itantra-ten.vercel.app`).
- [ ] **Settings → Git:** Confirm repository is `Narendra-104/i-Tantra` (`main`).
- [ ] **Settings → Build and Deployment → Root Directory:** Set to `.` (Repository Root — clear `web` if present).
- [ ] **Settings → Environment Variables:** Set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` pointing to Stage 3 backend host.
- [ ] Trigger fresh Production deployment of `main` (`f372830`) without deleting deployment history.

## Stage 5 — Live Production Smoke & SEO Verification
- [ ] Verify **Primary Production Domain** (not `*-git-main-*` preview URL) returns `HTTP 200` for `/`, `/language`, `/overview`, `/login`, `/register`.
- [ ] Confirm `X-Robots-Tag: noindex` is **NOT** returned on Primary Production Domain public routes.
- [ ] Confirm `/robots.txt` (`text/plain`), `/sitemap.xml` (`application/xml`), `/llms.txt` (`text/plain`), `/favicon.svg`, `/manifest.webmanifest` (`application/manifest+json`), and `/og-image.png` return actual files (not HTML).
- [ ] Confirm HTTP security headers (`Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) are present.
- [ ] Register & log in test `USER` + `DEPARTMENT` accounts, verify Web↔Web real-time WebSocket message + receipt + simulated non-emergency SOS flow cleanly, and confirm `0` console errors.
- [ ] Run PageSpeed Insights (Mobile + Desktop) against Primary Production Domain.
