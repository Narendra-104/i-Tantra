# i-Tantra Hybrid Ecosystem — Production Readiness Audit

**Repository:** `https://github.com/Narendra-104/i-Tantra.git` (`main`)  
**Verified Baseline Commit:** `f372830117b229e06a422c2ff770baf1cdea377a` (`f372830`)  
**Workspace:** `C:\Users\Narendra\Downloads\iTantra-Hybrid`  
**Original Project Isolation:** Original `C:\Users\Narendra\Downloads\iTantra`, `iTantra-v29.apk`, `iTantraa.git`, and `https://itantra-ten.vercel.app/` untouched.

---

## 1. Local Codebase & Configuration Readiness (`READY`)

| Domain | Verified Capability & Configuration | Status |
|---|---|---|
| **Git & Working Tree** | Branch `main` at `f372830`, `origin = https://github.com/Narendra-104/i-Tantra.git` (only local `web/tsconfig.tsbuildinfo` dirty) | **READY** |
| **Authentication & RBAC** | Argon2id password hashing, HS256 JWT, SHA-256 single-use refresh tokens with reuse chain revocation, self/admin user guards, 6-department RBAC (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`) | **READY** (13/13 `pytest` passed) |
| **REST & Real-Time WS** | Versioned `/api/v1/*` REST + `/api/v1/ws` WebSocket (`ping`/`pong`, `message.send` 32 KB cap, `message.ack`/`nack`, SOS broadcast, GPS privacy `403`, batched `sync/push` & `sync/pull`) | **READY** (Local + Cross-Platform E2E passed) |
| **Database & Migrations** | SQLAlchemy async + `asyncpg`, `normalize_database_url` (`postgres://`/`postgresql://` -> `postgresql+asyncpg://`, `?sslmode=require` -> `?ssl=require`), pooling (`pool_pre_ping=True`, `pool_size=5`, `max_overflow=10`), Alembic `0001_initial` + `0002_add_message_indexes` | **READY IN CODE** (PostgreSQL live runtime **NOT YET TESTED**) |
| **CORS, Security Headers & CSP** | FastAPI `CORSMiddleware` + `SecurityHeadersMiddleware` (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`, auth `Cache-Control: no-store`) + Vercel CSP & static headers (`vercel.json`, `web/vercel.json`) | **READY IN CODE** |
| **Logging & Audit Trail** | `uvicorn` standard server logging, `itantra.security` production JWT-secret warning, `itantra.ws`/`fcm`/`ai` loggers, persistent `audit_logs` table (`AUTH_REGISTER`, `AUTH_LOGIN`, `AUTH_LOGOUT`, `AUTH_REFRESH_REUSE_DETECTED`) | **READY** |
| **Vercel Frontend Build & SEO** | Lazy-split React routes (`367.51 kB` entry JS), `0` production npm vulns, `17/17` Vitest + `axe-core` WCAG tests, prerendered HTML routes, dynamic `sitemap.xml` / `robots.txt` / `og-image.png` / `llms.txt` | **READY** |

---

## 2. Hosting Architecture Split: Vercel vs. Persistent ASGI Service

| Component | Can Run on Vercel? | Recommended Production Placement | Technical Reason |
|---|---|---|---|
| **React/Vite Web Frontend (`web/dist`)** | **Yes (Primary)** | **Vercel CDN** (`Root Directory = .`, `vercel.json`) | Global HTTPS/HSTS CDN, static SEO assets, CSP & header rules |
| **Stateless REST Endpoints (`/api/v1/health`, `/departments`, `/auth/*`, `/messages`, `/sos`, `/sync/*`)** | **Yes** (`api/index.py`, when `Root Directory = .`) | **Persistent ASGI Backend** (or Vercel Python Functions as secondary HTTP fallback) | Vercel Serverless supports HTTP request/response if `DATABASE_URL` is Postgres; routing HTTP+WS to the same ASGI backend also simplifies cookie `SameSite` handling |
| **Persistent WebSocket Server (`/api/v1/ws`)** | **No** | **Persistent ASGI Host** (`backend/Dockerfile` on Render / Railway / Fly.io / VM) | Serverless Python functions cannot hold long-lived stateful WebSocket connections across clients (`ConnectionManager`) without replacing WebSockets |
| **Production Database** | Managed external service | **Managed PostgreSQL** (Neon / Supabase / Render Postgres / RDS) | Vercel `/tmp` SQLite is ephemeral and loses state across cold starts |

---

## 3. Incomplete / Unverified Live Items (Cannot Claim 100% Production Readiness Yet)

1. **Current Live Deployment State (`FAIL`):** `https://itantraa-git-main-ng24.vercel.app/` still serves older bundle `05eeff6`, returns `404` on `/api/v1/*` and `wss://.../api/v1/ws`, and is a preview alias forcing `X-Robots-Tag: noindex`.
2. **External Managed Services Required:** Managed **PostgreSQL** and a **Persistent ASGI WebSocket Host** have not been provisioned or wired to Vercel environment variables yet.
3. **Live Verification Pending Post-Deploy:** Live PostgreSQL `"database_dialect": "postgresql"`, live `wss://` Web↔Web messaging, live custom CSP/security headers, and live PageSpeed Insights on the Primary Production Domain remain **NOT TESTED** until external infrastructure is configured and deployment is approved.
