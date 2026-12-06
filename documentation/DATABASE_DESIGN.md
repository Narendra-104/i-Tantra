# Database Design — PostgreSQL & Android Room v5

## 1. Central PostgreSQL Schema (`database/schema/schema.sql`)
- `roles` (`USER`, `DEPARTMENT`)
- `departments` (`NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`)
- `users` (UUID PK, Argon2id `password_hash`, `role`, `department_id`, `is_active`, `is_admin`, `is_online`, `deleted_at`)
- `devices` (`device_identifier`, `platform` `ANDROID|WEB`, `fcm_token`)
- `conversations` (`conversation_key`, `conversation_type` `DIRECT|DEPARTMENT|GLOBAL|SOS`, `department_id`)
- `conversation_members` (unique `(conversation_id, user_id)`)
- `messages` (`idempotency_key` unique, `legacy_msg_id`, `sender_id`, `receiver_id`, `department_id`, `priority`, `language`, `latitude`, `longitude`, `status`)
- `message_receipts` (unique `(message_id, user_id)`, `status`, `delivered_at`, `read_at`)
- `emergency_alerts` (`status`: `ACTIVE|ACKNOWLEDGED|DISPATCHED|RESOLVED|CANCELLED`, `acknowledged_by`)
- `location_updates` (coordinate range constraints, explicit sharing target)
- `refresh_tokens` (SHA-256 `token_hash`, `revoked_at`, `replaced_by_token_hash`)
- `notifications`
- `audit_logs`

## 2. Android Room Database (`AppDatabase` v5)
- Preserves migrations `1->2`, `1->3`, `2->3`, `3->4`.
- Adds `MIGRATION_4_5`: adds `uuid`, `idempotencyKey`, `syncStatus`, `transportType`, `serverMessageId`, `readAt` to `messages`, and creates `pending_sync_messages`.
