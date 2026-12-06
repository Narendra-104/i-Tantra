# i-Tantra Hybrid Ecosystem — Live Production Verification Report

**Target URL Inspected:** `https://itantraa-git-main-ng24.vercel.app/`  
**Expected Repository:** `https://github.com/Narendra-104/i-Tantra.git`  
**Expected Commit:** `f074d713f4671102fa601f6b371970d3eca3da02` (`f074d71`)  
**Verification Mode:** Strictly Read-Only (no production settings modified, no deployments triggered, no commits pushed, no emergency alerts sent, original `iTantra` / `iTantra-v29.apk` untouched)  
**Verified At:** `2026-12-06T15:48+05:30`

---

## Executive Summary

**Overall Live Verification Status:** **FAIL / DEPLOYMENT MISMATCH**  
While the frontend UI renders over HTTPS (`200 OK`, `Performance: 100`, `Accessibility: 100`), the live URL `https://itantraa-git-main-ng24.vercel.app/` exhibits three critical gaps:
1. **Stale / Mismatched Deployment:** It serves the older `05eeff6` frontend bundle (`/assets/index-Cs9jNawQ.js`, `450,311` bytes, `497`-byte minimal `index.html`) rather than commits `3800cfd` → `c76b0ae` → `f074d71` (`367.51 kB` lazy-split bundle + SEO/prerender assets).
2. **Backend API & WebSockets Unmounted (`HTTP 404`):** All `/api/v1/*` endpoints (`/api/v1/health`, `/api/v1/departments`, `/api/v1/auth/me`, `OPTIONS /api/v1/health`, `wss://.../api/v1/ws`) return Vercel `404 NOT_FOUND` (`X-Vercel-Error: NOT_FOUND`), indicating Vercel Root Directory is likely `web/` (using `web/vercel.json`) or `/api/index.py` is not mounted on this Vercel deployment.
3. **Preview Branch Header Blocks Indexing:** Vercel injects `X-Robots-Tag: noindex` across all routes (`*-git-main-*` preview/branch alias), causing Lighthouse live SEO to score `45/100`.

---

## CHECK 1 — Deployment

| Sub-Check | Result | Observed Evidence |
|---|---|---|
| Live site HTTP reachability & latency | **PASS** | `GET /` returned `HTTP 200` in `718.2 ms` (`text/html; charset=utf-8`), served from `Server: Vercel` (`x-vercel-id: bom1::...`). |
| Preview vs. Production deployment | **FAIL** | URL `itantraa-git-main-ng24.vercel.app` is a **Git branch preview URL** (`*-git-main-*`); Vercel attaches `X-Robots-Tag: noindex` on `/`, `/overview`, `/login`, `/register`, and `/api/*`. |
| Deployed Git commit (`f074d71`) | **FAIL** | Live `index.html` is `497` bytes referencing `/assets/index-Cs9jNawQ.js` (`450,311` bytes) with no `<meta name="description">`, `og:*`, or lazy chunks. That exact bundle fingerprint belongs to `05eeff6`, not `f074d71` / `c76b0ae` / `3800cfd`. |
| Correct Vercel project linkage | **BLOCKED** | Local `vercel` CLI token is invalid (`Error: The specified token is not valid`), preventing inspection of Vercel dashboard project-to-repo linkage or Root Directory settings. Additionally, `itantraa-git-main-ng24` naming suggests the Vercel project may be named `itantraa` (or connected with Root Directory = `web/`). |

---

## CHECK 2 — Frontend

| Sub-Check | Result | Observed Evidence |
|---|---|---|
| Public routes (`/`, `/language`, `/overview`, `/login`, `/register`) | **PASS** | All five returned `HTTP 200` (`354.5 ms`–`718.2 ms`), and headless Chrome rendered valid React DOMs: `/language` (`len=8825`, `h1="Welcome to iTantra"`, `12` buttons), `/overview` (`len=4176`, `h1="Unified Offline Mesh + Internet Emergency Communication"`), `/login` (`len=8842`, `h1="iTantra"`, `2` inputs, `4` buttons), `/register` (`len=10048`, `h1="i-Tantra"`, `8` inputs, `5` buttons). |
| JavaScript & CSS loading | **PASS** | `/assets/index-Cs9jNawQ.js` → `HTTP 200` (`459.3 ms`, `application/javascript; charset=utf-8`, `450,311` bytes); `/assets/index-lwudiSx_.css` → `HTTP 200` (`329.4 ms`, `text/css; charset=utf-8`, `5,665` bytes). |
| Browser console errors | **FAIL** | Headless Chrome / Lighthouse reported console error `Failed to load resource: the server responded with a status of 404 ()` on `https://itantraa-git-main-ng24.vercel.app/api/v1/health`. |
| Responsive mobile & desktop layouts | **PASS** | Lighthouse Mobile (`100` Perf / `100` A11y) and Desktop (`100` Perf / `100` A11y) passed viewport, tap-target, and overflow checks with `0` accessibility failures. |
| Missing 404 handling for unknown routes | **FAIL** | `/nonexistent-seo-check-404` returned `HTTP 200` (`index.html`) due to SPA catch-all rewrite. |

---

## CHECK 3 — Backend

| Sub-Check | Result | Observed Evidence |
|---|---|---|
| `/api/v1/health` live endpoint | **FAIL** | `GET https://itantraa-git-main-ng24.vercel.app/api/v1/health` returned `HTTP 404` (`84.0 ms`, `text/plain; charset=utf-8`, body `'The page could not be found\n\nNOT_FOUND'`). `/api/v1/departments` (`408.3 ms`) and `/api/v1/auth/me` (`158.3 ms`) also returned `HTTP 404`. |
| Production database connectivity & dialect | **FAIL / NOT TESTED** | Could not verify PostgreSQL or SQLite live connectivity because `/api/v1/health` is unmounted (`404 NOT_FOUND`) on the live deployment. **PostgreSQL is NOT verified on production.** |
| Live CORS preflight & API error handling | **FAIL** | `OPTIONS /api/v1/health` returned Vercel `HTTP 404` (`X-Vercel-Error: NOT_FOUND`) with no `Access-Control-Allow-Origin` header because FastAPI is not serving `/api/*` on this URL. |

---

## CHECK 4 — Security

| Sub-Check | Result | Observed Evidence |
|---|---|---|
| HTTPS & HSTS enforcement | **PASS** | HTTPS active with `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`. |
| HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) | **FAIL** | None of these custom security headers were present on live `/`, `/overview`, `/login`, or `/register` responses because `vercel.json` / `web/vercel.json` from `c76b0ae` is not deployed on this URL. |
| Live backend auth / JWT / refresh-token handling | **FAIL / BLOCKED** | `/api/v1/auth/me` returned Vercel `404 NOT_FOUND` instead of FastAPI `401 Unauthorized`; cloud JWT/refresh-token flows cannot be exercised against this deployment until `/api/index.py` is mounted. |
| Live WebSocket security | **FAIL / BLOCKED** | `wss://itantraa-git-main-ng24.vercel.app/api/v1/ws` rejected handshake with `InvalidStatus: HTTP 404`. (Additionally, Vercel Python serverless does not support persistent stateful WebSockets without an external stateful ASGI host such as Render/Railway/Fly/VM.) |
| Secret exposure check | **PASS** | No secrets, keys, or tokens observed in live `index.html`, JS bundle headers, or HTTP responses. |

---

## CHECK 5 — Communication

| Sub-Check | Result | Observed Evidence |
|---|---|---|
| Live WebSocket connectivity | **FAIL** | `wss://itantraa-git-main-ng24.vercel.app/api/v1/ws` failed handshake (`HTTP 404`). |
| Live Web-to-Web account messaging | **BLOCKED** | Blocked because `/api/v1/*` returns `HTTP 404` and WebSockets fail with `404` on this Vercel URL; Web app falls back to local single-browser IndexedDB mode only. |
| Live Android-to-Web integration | **NOT TESTED** | No physical Android device attached during this live probe, and live cloud `/api/v1` + WebSocket server is unavailable (`404`). |

---

## CHECK 6 — SEO

| Sub-Check | Result | Observed Evidence |
|---|---|---|
| `robots.txt` live check | **FAIL** | `GET /robots.txt` returned `HTTP 200` (`text/html; charset=utf-8`, `497`-byte `index.html`); Lighthouse `robots-txt` failed (`Syntax not understood`). |
| `sitemap.xml` live check | **FAIL** | `GET /sitemap.xml` returned `HTTP 200` (`text/html; charset=utf-8`, `497`-byte `index.html`). |
| `llms.txt`, `favicon.svg`, `manifest.webmanifest`, `og-image.png` | **FAIL** | All four returned `text/html; charset=utf-8` (`497`-byte `index.html`) because commit `3800cfd` / `c76b0ae` is not live on this URL. |
| Canonical URLs, meta descriptions & Open Graph metadata | **FAIL** | Live HTML had `desc=None`, `canon=None`, `og_img=None`, and identical raw `<title>` across `/`, `/language`, `/overview`, `/login`, `/register`. |
| Prerendered route HTML | **FAIL** | All public routes returned identical `497`-byte SPA `index.html` (`<div id="root"></div>`), lacking commit `c76b0ae` prerendered HTML. |
| Crawlability (`X-Robots-Tag`) | **FAIL** | Vercel branch preview URL forces `X-Robots-Tag: noindex`, failing Lighthouse `is-crawlable`. |

---

## CHECK 7 — Live Lighthouse Audits (`https://itantraa-git-main-ng24.vercel.app/`)

Executed via Google Chrome headless Lighthouse against the live URL:

| Profile | Performance | Accessibility | Best Practices | SEO | Agentic Browsing | Failed SEO Audits |
|---|---:|---:|---:|---:|---:|---|
| **Mobile (Live)** | **100** | **100** | **96** | **45** | **50** | `is-crawlable` (`x-robots-tag: noindex`), `meta-description`, `robots-txt` |
| **Desktop (Live)** | **100** | **100** | **96** | **45** | **50** | `is-crawlable` (`x-robots-tag: noindex`), `meta-description`, `robots-txt` |

- **Best Practices (`96`):** Only `errors-in-console` failed (`HTTP 404` on `/api/v1/health`).

---

## Required Actions to Bring Production to Full Pass

*(None executed here due to read-only constraint — requires your dashboard action / approval):*
1. **Verify Vercel Project Repo & Root Directory:** Ensure the Vercel project for the new **i-Tantra** repository (`https://github.com/Narendra-104/i-Tantra.git`) has **Root Directory = `.` (repository root)** so root `vercel.json` builds `web/` AND mounts `/api/index.py`, and check why Vercel has not promoted commits `3800cfd` / `c76b0ae` / `f074d71` beyond `05eeff6` (check Vercel Dashboard → Deployments → Build Logs).
2. **Audit the Primary Production Domain (Not `*-git-main-*`):** Test the primary production domain assigned by Vercel (which does **not** emit `X-Robots-Tag: noindex`) once `f074d71` builds cleanly.
3. **Configure Production Environment Variables & Stateful WS Host:** Set production `DATABASE_URL` (PostgreSQL) and `JWT_SECRET_KEY` in Vercel, and host persistent WebSocket (`/api/v1/ws`) traffic on a persistent ASGI server (Render / Railway / Fly / VPS) if live cross-device WebSockets are required in production.
