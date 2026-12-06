# i-Tantra Hybrid Ecosystem — Production Rollback Plan

**Preservation Boundary:** Rollbacks apply strictly to the new **i-Tantra Hybrid** Vercel project, persistent backend service, and managed PostgreSQL database. Never alter `https://itantra-ten.vercel.app/`, `Narendra-104/iTantraa.git`, `C:\Users\Narendra\Downloads\iTantra`, or `iTantra-v29.apk`.

---

## 1. Rollback Triggers

Initiate rollback immediately if any post-deployment check fails within 15 minutes of release:
1. `GET /api/v1/health` returns non-200, `"status": "degraded"`, or `"database_dialect": "sqlite"` in production.
2. Authentication (`/auth/login`, `/auth/register`, `/auth/refresh`) fails or CORS blocks the Vercel production origin.
3. Persistent WebSocket (`/api/v1/ws`) connections drop continuously or fail handshake on `wss://`.
4. Critical UI regression or CSP violation blocks Login, SOS, Track Me, Chats, or Settings in browser console.

---

## 2. Frontend Rollback (Vercel CDN — Instant, Zero Data Loss)

1. Open **Vercel Dashboard → Project → Deployments**.
2. Locate the last known healthy Production deployment (do **not** delete failed deployments so logs remain auditable).
3. Select **⋯ → Instant Rollback / Promote to Production**.
4. Verify `/` and `/login` load without console errors within 60 seconds.

---

## 3. Backend ASGI Rollback (Render / Railway / Fly.io / Docker)

1. Revert to the previous healthy container image or deployment revision in the backend host dashboard (or check out prior verified commit SHA `7165ea5` / `c76b0ae` in an isolated deploy branch if a code regression is suspected).
2. Re-verify `GET /api/v1/health` and `wss://<backend-host>/api/v1/ws`.
3. During brief backend downtime, Web IndexedDB (`pending_queue`) and Android Room/WorkManager preserve outbound messages locally without silent loss until backend recovery.

---

## 4. Database Rollback (Managed PostgreSQL + Alembic)

1. **Before every schema upgrade:** Confirm fresh automated snapshot or run `pg_dump --format=custom --no-owner -f pre_deploy_backup.dump "$DATABASE_URL"`.
2. **Schema-only downgrade (non-destructive index change `0002` -> `0001`):**
   ```sh
   alembic downgrade 0001_initial
   ```
   *(Verified reversible: `0002_add_message_indexes` drops only `idx_messages_dept_time` and `idx_messages_conv_time` without touching table rows.)*
3. **Data corruption / failed structural migration:** Restore managed PostgreSQL Point-In-Time Recovery (PITR) snapshot to the timestamp immediately preceding deployment, then point `DATABASE_URL` to the restored instance.
