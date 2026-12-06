# i-Tantra Hybrid Ecosystem — Production Environment Variables Reference

**Security Rule:** Never store real secrets, passwords, API keys, or live `DATABASE_URL` connection strings in Git, `.env.example`, or frontend bundles. Configure production values only in your hosting provider's encrypted environment settings.

---

## 1. Backend ASGI Service Variables (Render / Railway / Fly.io / Docker)

| Variable | Required | Production Value / Guidance |
|---|---|---|
| `APP_NAME` | No | `i-Tantra Hybrid API` |
| `APP_ENV` | **Yes** | `production` (triggers security warnings if dev JWT secret remains) |
| `DEBUG` | **Yes** | `false` |
| `JWT_SECRET_KEY` | **Yes** | Random >= 64-character high-entropy secret |
| `JWT_ALGORITHM` | No | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `30` |
| `COOKIE_SECURE` | **Yes** | `true` |
| `COOKIE_SAMESITE` | **Yes** | `none` *(if backend is on a separate domain from Vercel)* or `lax` *(if same origin)* |
| `RATE_LIMIT_PER_MINUTE` | No | `120` *(auth endpoints enforce `min(limit, 20)/min` automatically)* |
| `CORS_ORIGINS` | **Yes** | Exact comma-separated Vercel Production URL(s), e.g. `https://<prod-domain>` |
| `DATABASE_URL` | **Yes** | Managed PostgreSQL URI (`postgresql+asyncpg://...` or `postgres://...?sslmode=require`; auto-normalized) |
| `REDIS_URL` | Optional | Managed Redis URI (`redis://...`) if scaling beyond 1 ASGI worker |
| `AI_PROVIDER` | No | `mock` *(default, no paid AI key needed)* or `openai` |
| `OPENAI_API_KEY` | Optional | Empty unless `AI_PROVIDER=openai` |
| `OPENAI_MODEL` | No | `gpt-4o-mini` |
| `FIREBASE_CREDENTIALS_PATH` | Optional | Path to Firebase Admin service account JSON inside container/secret mount |

---

## 2. Vercel Frontend Project Variables

Configure under **Vercel Dashboard → Project → Settings → Environment Variables**:

| Variable | Required | Value Guidance |
|---|---|---|
| `VITE_API_BASE_URL` | **Yes (with persistent ASGI backend)** | `https://<backend-domain>/api/v1` |
| `VITE_WS_BASE_URL` | **Yes (with persistent ASGI backend)** | `wss://<backend-domain>/api/v1/ws` |
| `VITE_SITE_URL` | Optional | Primary HTTPS production origin (falls back automatically to Vercel's `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` during `npm run build`) |

*(Note: If you also route `/api/*` serverless REST endpoints on Vercel alongside `api/index.py`, mirror `APP_ENV`, `DATABASE_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS`, `COOKIE_SECURE`, and `COOKIE_SAMESITE` in Vercel Environment Variables as well.)*

---

## 3. Safe `.env.example` Reference Template (Placeholders Only)

The repository [`.env.example`](file:///C:/Users/Narendra/Downloads/iTantra-Hybrid/.env.example) already ships safe non-secret defaults for local development. For production deployment templates, use placeholders only:

```env
APP_NAME=i-Tantra Hybrid API
APP_ENV=production
DEBUG=false

JWT_SECRET_KEY=CHANGE_ME_64_CHAR_RANDOM_PRODUCTION_SECRET
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30
COOKIE_SECURE=true
COOKIE_SAMESITE=none
RATE_LIMIT_PER_MINUTE=120

CORS_ORIGINS=https://CHANGE_ME_VERCEL_PRODUCTION_DOMAIN
DATABASE_URL=postgresql+asyncpg://CHANGE_ME_USER:CHANGE_ME_PASSWORD@CHANGE_ME_HOST:5432/itantra_hybrid?ssl=require

REDIS_URL=
AI_PROVIDER=mock
OPENAI_API_KEY=
FIREBASE_CREDENTIALS_PATH=

VITE_API_BASE_URL=https://CHANGE_ME_BACKEND_HOST/api/v1
VITE_WS_BASE_URL=wss://CHANGE_ME_BACKEND_HOST/api/v1/ws
VITE_SITE_URL=https://CHANGE_ME_VERCEL_PRODUCTION_DOMAIN
```
