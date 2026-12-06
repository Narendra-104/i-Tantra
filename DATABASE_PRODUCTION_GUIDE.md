# i-Tantra Hybrid Ecosystem — Database & PostgreSQL Production Guide

## 1. Engine, Driver & SSL Configuration (`backend/app/config.py`, `db.py`)

- **ORM / Migration Stack:** SQLAlchemy `2.0+` async (`AsyncSession`), `asyncpg` for PostgreSQL, `aiosqlite` for local development/tests, Alembic (`backend/migrations/`).
- **URL Normalization (`normalize_database_url`):**
  - Converts `postgres://...` and `postgresql://...` -> `postgresql+asyncpg://...`.
  - Translates managed PostgreSQL `?sslmode=require|verify-ca|verify-full` -> `?ssl=require` and removes unsupported `channel_binding` query parameters so `asyncpg` connects cleanly to Neon, Supabase, Render Postgres, Vercel Postgres, and Railway.
- **Connection Pooling (`db.py`):** PostgreSQL connections enable `pool_pre_ping=True`, `pool_size=5`, `max_overflow=10`.
- **Alembic Migrations:**
  - `backend/migrations/env.py` resolves `get_settings().normalized_database_url`.
  - Revisions verified locally (`ALEMBIC_EXIT=0`):
    - `0001_initial`: Creates `roles`, `departments`, `users`, `devices`, `conversations`, `conversation_members`, `messages`, `message_receipts`, `emergency_alerts`, `location_updates`, `refresh_tokens`, `notifications`, `audit_logs`.
    - `0002_add_message_indexes`: Adds composite indexes `idx_messages_conv_time` and `idx_messages_dept_time`.

---

## 2. Production PostgreSQL Rules & Health Verification

- **SQLite Prohibition in Production:** When `VERCEL` or local SQLite defaults are active without `DATABASE_URL`, `/api/v1/health` reports `"database_dialect": "sqlite"`. In Vercel `/tmp`, SQLite is ephemeral and **not acceptable for production persistence**.
- **Verify Live PostgreSQL:** After configuring `DATABASE_URL` in production, `GET /api/v1/health` must return `"database": "connected"` and `"database_dialect": "postgresql"`. *(Live PostgreSQL connectivity is currently NOT VERIFIED because `itantraa-git-main-ng24.vercel.app` returned `404` on `/api/v1/health`.)*
- **Backup & Recovery Strategy:** Enable automated daily snapshots + Point-In-Time Recovery (PITR) on managed PostgreSQL (Neon/Supabase/Render/RDS) and run `pg_dump --format=custom` prior to schema upgrades.
