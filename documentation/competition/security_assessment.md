# Security Assessment Report — i-Tantra Hybrid Ecosystem

**Evidence Date:** 2026-12-06

## Implemented Controls & Verified Tests
1. **Password Hashing:**
   - Backend uses **Argon2id** (`argon2-cffi`, `time_cost=2`, `memory_cost=65536`, `parallelism=2`) in `backend/app/core/security.py`.
   - Android replaces legacy plaintext `KEY_PASSWORD` in `IdentityRepository.kt` with salted **PBKDF2-HMAC-SHA256** (65,536 iterations) stored inside `EncryptedSharedPreferences` (`SecureTokenStorage.kt`, Android Keystore `MasterKey` AES256-GCM).
2. **Token & Session Management:**
   - Short-lived JWT access tokens (`15 min` default) + rotating opaque refresh tokens hashed with SHA-256 in `refresh_tokens`.
   - Refresh token reuse after rotation or logout returns HTTP `401` (verified in `test_auth_and_security.py::test_register_login_refresh_logout_rotation`).
   - Web sets `HttpOnly`, `SameSite=lax` cookies and never stores access tokens in `localStorage`.
3. **RBAC & Data Privacy:**
   - Enforced `USER` vs `DEPARTMENT` vs `is_admin` checks on `/messages`, `/conversations`, `/sos/{id}`, `/location/{user_id}`, and `/api/v1/ws` (verified in `test_messages_and_sync.py` & `test_sos_and_location.py`).
   - Coordinate validation rejects `(0.0, 0.0)` and out-of-bounds coordinates on backend schemas, Android `HybridMessageContract`, and `PacketCodec` (`PacketSecurityValidationTest.kt`).
4. **Network & Rate Limiting:**
   - `SlidingWindowRateLimiter` middleware (`120 req/min`), strict CORS origin allowlist, `network_security_config.xml` disabling cleartext traffic except explicit local dev hosts (`localhost`, `127.0.0.1`, `10.0.2.2`).

## Pending Production Hardening (External Infra)
- TLS/HTTPS & WSS reverse-proxy termination (Nginx/cloud ingress) and `COOKIE_SECURE=true` in production `.env`.
- Running `npm audit` / `pip-audit` resolution for 6 transitive npm advisories reported during `npm install`.
