# i-Tantra Hybrid Ecosystem — Persistent Backend Deployment Guide

## 1. Why a Persistent ASGI Service is Required

Real-time messaging (`ConnectionManager` in `backend/app/websocket/connection_manager.py`), instant SOS alerting, online peer presence (`user.online` / `user.offline`), and delivery ACK/NACK receipts require persistent bi-directional WebSocket connections at `/api/v1/ws`. Stateless serverless functions terminate after each HTTP response and cannot maintain long-lived WebSocket sockets.

---

## 2. Container & Runtime Setup (`backend/Dockerfile`, `docker-compose.yml`)

The backend ships with production-ready container definitions:
- **Container Entrypoint (`backend/Dockerfile`):**
  ```sh
  alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000
  ```
- **Local / Self-Hosted Stack (`docker-compose.yml`):** Orchestrates `postgres:16-alpine`, `redis:7-alpine`, `backend` (`uvicorn`), and `web` (`infrastructure/docker/web.Dockerfile` + `infrastructure/nginx/nginx.conf` with HTTP `Upgrade: websocket` proxying).
- **Platform Compatibility:** Deployable directly from `backend/` on **Render**, **Railway**, **Fly.io**, or **AWS/GCP/Azure VM/Cloud Run**.

---

## 3. Required Production Environment Variables

Configure directly in your hosting provider's secret store (never commit `.env`):
- `APP_ENV=production`
- `JWT_SECRET_KEY` *(minimum 32–64 random chars)*
- `DATABASE_URL` *(managed PostgreSQL connection string)*
- `CORS_ORIGINS` *(exact comma-separated Vercel production origin(s), e.g. `https://<prod-domain>`)*
- `COOKIE_SECURE=true`
- `COOKIE_SAMESITE=none` *(required when Web runs on Vercel and API/WS runs on a separate domain)*
- `RATE_LIMIT_PER_MINUTE=120`
- *(Optional)* `REDIS_URL`, `FIREBASE_CREDENTIALS_PATH`, `AI_PROVIDER=mock` (`openai` + `OPENAI_API_KEY` optional).
