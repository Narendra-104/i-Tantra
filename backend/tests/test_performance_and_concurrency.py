import asyncio
import time
import uuid
import pytest


@pytest.mark.asyncio
async def test_concurrent_users_department_isolation_and_batch_efficiency(client):
    async def register_user(idx: int, role: str = "USER", dept: str | None = None):
        resp = await client.post(
            "/api/v1/auth/register",
            headers={"x-forwarded-for": f"198.51.100.{idx + 10}"},
            json={
                "username": f"conc_user_{idx}_{uuid.uuid4().hex[:6]}",
                "full_name": f"Concurrent User {idx}",
                "password": "Password123!",
                "role": role,
                "department_id": dept,
                "platform": "WEB",
            },
        )
        assert resp.status_code == 201
        return resp.json()

    users = await asyncio.gather(
        register_user(1, "USER"),
        register_user(2, "USER"),
        register_user(3, "DEPARTMENT", "FIRE"),
        register_user(4, "DEPARTMENT", "MEDICAL"),
        register_user(5, "USER"),
        register_user(6, "USER"),
    )

    u1, u2, fire_dept, med_dept, u5, _ = users
    h_u1 = {"Authorization": f"Bearer {u1['access_token']}"}
    h_u2 = {"Authorization": f"Bearer {u2['access_token']}"}
    h_fire = {"Authorization": f"Bearer {fire_dept['access_token']}"}
    h_med = {"Authorization": f"Bearer {med_dept['access_token']}"}

    # Privilege escalation check: USER cannot change own role or is_active
    esc = await client.patch(
        f"/api/v1/users/{u1['user']['id']}",
        headers=h_u1,
        json={"role": "DEPARTMENT", "department_id": "FIRE", "is_active": False},
    )
    assert esc.status_code == 200
    assert esc.json()["role"] == "USER"
    assert esc.json()["is_active"] is True

    # SQL-injection-style identifier in search query does not break or leak unauthorized data
    sqli = await client.get("/api/v1/messages?peer_user_id=' OR '1'='1", headers=h_u1)
    assert sqli.status_code == 200
    assert sqli.json() == []

    # Direct conversation membership check (u5 cannot inject message into u1<->u2 DM)
    dm = await client.post(
        "/api/v1/messages",
        headers=h_u1,
        json={
            "idempotency_key": f"dm-{uuid.uuid4().hex}",
            "receiver_id": u2["user"]["id"],
            "content": "Private emergency ping",
            "priority": "NORMAL",
        },
    )
    assert dm.status_code == 201
    conv_id = dm.json()["conversation_id"]
    hijack = await client.post(
        "/api/v1/messages",
        headers={"Authorization": f"Bearer {u5['access_token']}"},
        json={
            "idempotency_key": f"hijack-{uuid.uuid4().hex}",
            "conversation_id": conv_id,
            "content": "Unauthorized outsider",
            "priority": "NORMAL",
        },
    )
    assert hijack.status_code == 403

    # Batch push 20 messages and verify batched pull performance + department isolation
    t0 = time.perf_counter()
    batch = [
        {
            "idempotency_key": f"batch-{i}-{uuid.uuid4().hex}",
            "department_id": "FIRE" if i % 2 == 0 else "MEDICAL",
            "message_type": "SOS" if i % 5 == 0 else "DATA",
            "priority": "SOS" if i % 5 == 0 else "URGENT",
            "content": f"Emergency packet #{i}",
            "language": "en",
        }
        for i in range(20)
    ]
    push_res = await client.post("/api/v1/sync/push", headers=h_u1, json={"messages": batch})
    assert push_res.status_code == 200
    assert len(push_res.json()["accepted"]) == 20

    pull_fire, pull_med, list_fire_sos = await asyncio.gather(
        client.get("/api/v1/sync/pull?limit=100", headers=h_fire),
        client.get("/api/v1/sync/pull?limit=100", headers=h_med),
        client.get("/api/v1/sos?limit=100", headers=h_fire),
    )
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    assert elapsed_ms < 5000.0

    assert pull_fire.status_code == 200
    assert pull_med.status_code == 200
    assert list_fire_sos.status_code == 200

    fire_depts = {m["department_id"] for m in pull_fire.json()["messages"] if m["department_id"]}
    med_depts = {m["department_id"] for m in pull_med.json()["messages"] if m["department_id"]}
    assert "MEDICAL" not in fire_depts
    assert "FIRE" not in med_depts
    assert all(a["target_department_id"] != "MEDICAL" for a in list_fire_sos.json())

    # u2 cannot list u1's private location unless shared or emergency
    loc = await client.post(
        "/api/v1/location",
        headers=h_u1,
        json={"latitude": 28.6139, "longitude": 77.2090, "is_emergency": False},
    )
    assert loc.status_code == 201
    denied_loc = await client.get(f"/api/v1/location/{u1['user']['id']}", headers=h_u2)
    assert denied_loc.status_code == 403

    # Verify /ai/classify Pydantic length bound rejects oversized payload (>2000 chars) cleanly
    bad_ai = await client.post("/api/v1/ai/classify", json={"content": "x" * 2500})
    assert bad_ai.status_code == 422
    ok_ai = await client.post("/api/v1/ai/classify", json={"content": "Medical emergency trapped in flood"})
    assert ok_ai.status_code == 200
    assert ok_ai.json()["advisory_only"] is True

