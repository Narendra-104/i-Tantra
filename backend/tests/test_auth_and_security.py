import pytest


@pytest.mark.asyncio
async def test_health_and_departments(client):
    health = await client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    depts = await client.get("/api/v1/departments")
    assert depts.status_code == 200
    ids = {d["id"] for d in depts.json()}
    assert ids == {"NDRF", "MEDICAL", "FIRE", "POLICE", "RAILWAY", "CIVIL"}


@pytest.mark.asyncio
async def test_register_login_refresh_logout_rotation(client):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "username": "citizen_alpha",
            "full_name": "Citizen Alpha",
            "password": "StrongPassword123!",
            "mobile_number": "+919999000001",
            "role": "USER",
            "device_identifier": "IT-ANDROID-001",
            "device_name": "Pixel Test",
            "platform": "ANDROID",
        },
    )
    assert reg.status_code == 201
    data = reg.json()
    assert data["user"]["role"] == "USER"
    access1 = data["access_token"]
    refresh1 = data["refresh_token"]

    # Check HttpOnly cookie is set
    assert "itantra_access_token" in reg.cookies

    # /me with bearer
    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access1}"})
    assert me.status_code == 200
    assert me.json()["username"] == "citizen_alpha"

    # Refresh rotates refresh token
    ref = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh1})
    assert ref.status_code == 200
    refresh2 = ref.json()["refresh_token"]
    assert refresh2 != refresh1

    # Reusing old refresh token fails
    reuse = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh1})
    assert reuse.status_code == 401

    # Logout revokes active refresh token
    out = await client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": refresh2},
        headers={"Authorization": f"Bearer {ref.json()['access_token']}"},
    )
    assert out.status_code == 200
    after_out = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh2})
    assert after_out.status_code == 401


@pytest.mark.asyncio
async def test_unauthorized_access_rejected(client):
    resp = await client.get("/api/v1/messages")
    assert resp.status_code == 401

    bad = await client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert bad.status_code == 401


@pytest.mark.asyncio
async def test_rate_limiter_returns_429_json(client, monkeypatch):
    from app import config

    monkeypatch.setattr(config.get_settings(), "rate_limit_per_minute", 2)
    r1 = await client.get("/api/v1/departments", headers={"x-forwarded-for": "203.0.113.99"})
    r2 = await client.get("/api/v1/departments", headers={"x-forwarded-for": "203.0.113.99"})
    r3 = await client.get("/api/v1/departments", headers={"x-forwarded-for": "203.0.113.99"})
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    assert "Rate limit" in r3.json()["detail"]
