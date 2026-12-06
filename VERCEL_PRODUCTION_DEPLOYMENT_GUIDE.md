# i-Tantra Hybrid Ecosystem — Vercel Production Deployment Guide

## 1. Vercel Project Configuration

| Parameter | Required Value | Notes |
|---|---|---|
| **Git Repository** | `Narendra-104/i-Tantra` (`main`) | Verify not linked to old `iTantraa` repo |
| **Root Directory** | `.` (Repository Root — empty/root) | **Do NOT set to `web`**, otherwise root `vercel.json`, `api/index.py`, and `requirements.txt` are skipped |
| **Framework Preset** | `Other` | Governed by root `vercel.json` |
| **Build Command** | `cd web && npm install && npm run build` | Defined in root `vercel.json`; runs `tsc -b && vite build && node scripts/generate-seo-dist.mjs` |
| **Output Directory** | `web/dist` | Defined in root `vercel.json` |

---

## 2. Routing, Headers & Static SEO Files (`vercel.json`, `web/vercel.json`)

- **Security Headers Applied (`/(.*)`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), microphone=(self), bluetooth=(self)`, and strict non-blocking `Content-Security-Policy`.
- **Static File MIME Types:** Explicit `Content-Type` headers configured for `/robots.txt`, `/sitemap.xml`, `/llms.txt`, and `/manifest.webmanifest`.
- **SPA & API Rewrites:** `/api/(.*)` -> `/api/index.py` (root `vercel.json`); `/((?!api/).*)` -> `/index.html` (after filesystem checks for static files in `web/dist`).

---

## 3. WebSocket Architecture on Vercel & Environment Variables

Vercel Python Serverless Functions (`api/index.py`) handle stateless HTTP endpoints (`/api/v1/health`, `/departments`, `/auth/*`, etc.), **but cannot host persistent stateful WebSockets (`/api/v1/ws`)**.

### Recommended Hybrid Split Configuration
1. Host persistent `backend/` (`backend/Dockerfile`) on a WebSocket-capable ASGI provider (Render, Railway, Fly.io, Cloud Run, or VM).
2. In **Vercel → Settings → Environment Variables**, configure:
   - `VITE_API_BASE_URL=https://<backend-domain>/api/v1`
   - `VITE_WS_BASE_URL=wss://<backend-domain>/api/v1/ws`
   - *(Optional if also enabling root `/api/index.py` REST endpoints on Vercel)*: `APP_ENV=production`, `DATABASE_URL=<postgres-url>`, `JWT_SECRET_KEY=<64-char-secret>`, `CORS_ORIGINS`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`.
3. **Production vs Preview Crawlability:** Vercel preview/branch URLs (`*-git-main-*.vercel.app`) automatically return `X-Robots-Tag: noindex`. Always validate final Lighthouse SEO and `sitemap.xml` against the **Primary Production Domain**.
