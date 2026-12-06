import uuid
import pytest


async def _register(client, username: str, role: str = "USER", dept: str | None = None):
    res = await client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "full_name": username.title(),
            "password": "Password123!",
            "role": role,
            "department_id": dept,
            "platform": "WEB",
        },
    )
    assert res.status_code == 201
    return res.json()


@pytest.mark.asyncio
async def test_direct_messaging_idempotency_and_receipts(client):
    alice = await _register(client, "alice_web")
    bob = await _register(client, "bob_android")
    charlie = await _register(client, "charlie_intruder")

    idem = str(uuid.uuid4())
    send1 = await client.post(
        "/api/v1/messages",
        headers={"Authorization": f"Bearer {alice['access_token']}"},
        json={
            "idempotency_key": idem,
            "receiver_id": bob["user"]["id"],
            "content": "Need water supplies at Sector 4",
            "priority": "NORMAL",
            "language": "en",
        },
    )
    assert send1.status_code == 201
    msg = send1.json()
    assert msg["status"] == "ACCEPTED"
    assert msg["delivered_count"] == 0

    # Duplicate retry returns exact same message ID
    send2 = await client.post(
        "/api/v1/messages",
        headers={"Authorization": f"Bearer {alice['access_token']}"},
        json={
            "idempotency_key": idem,
            "receiver_id": bob["user"]["id"],
            "content": "Need water supplies at Sector 4",
            "priority": "NORMAL",
            "language": "en",
        },
    )
    assert send2.status_code == 201
    assert send2.json()["id"] == msg["id"]

    # Unauthorized third party cannot fetch private message
    forbidden = await client.get(
        f"/api/v1/messages/{msg['id']}",
        headers={"Authorization": f"Bearer {charlie['access_token']}"},
    )
    assert forbidden.status_code == 403

    # Bob ACKs delivery and READ
    ack = await client.post(
        f"/api/v1/messages/{msg['id']}/ack",
        headers={"Authorization": f"Bearer {bob['access_token']}"},
    )
    assert ack.status_code == 200
    assert ack.json()["status"] == "DELIVERED"

    read = await client.post(
        f"/api/v1/messages/{msg['id']}/read",
        headers={"Authorization": f"Bearer {bob['access_token']}"},
    )
    assert read.status_code == 200
    assert read.json()["status"] == "READ"

    fetched = await client.get(
        f"/api/v1/messages/{msg['id']}",
        headers={"Authorization": f"Bearer {alice['access_token']}"},
    )
    assert fetched.json()["status"] == "READ"
    assert fetched.json()["read_count"] == 1


@pytest.mark.asyncio
async def test_department_isolation_and_offline_sync_push_pull(client):
    citizen = await _register(client, "citizen_sync")
    ndrf = await _register(client, "ndrf_officer", role="DEPARTMENT", dept="NDRF")
    fire = await _register(client, "fire_officer", role="DEPARTMENT", dept="FIRE")

    idem1 = str(uuid.uuid4())
    push = await client.post(
        "/api/v1/sync/push",
        headers={"Authorization": f"Bearer {citizen['access_token']}"},
        json={
            "messages": [
                {
                    "idempotency_key": idem1,
                    "department_id": "NDRF",
                    "content": "Bridge collapsed near river bank",
                    "priority": "SOS",
                    "language": "hi",
                }
            ]
        },
    )
    assert push.status_code == 200
    assert push.json()["accepted"][0]["duplicate"] is False

    # Re-push same key -> duplicate=True, no duplicate row
    push2 = await client.post(
        "/api/v1/sync/push",
        headers={"Authorization": f"Bearer {citizen['access_token']}"},
        json={
            "messages": [
                {
                    "idempotency_key": idem1,
                    "department_id": "NDRF",
                    "content": "Bridge collapsed near river bank",
                    "priority": "SOS",
                    "language": "hi",
                }
            ]
        },
    )
    assert push2.status_code == 200
    assert push2.json()["accepted"][0]["duplicate"] is True

    # NDRF pulls the message & SOS alert; FIRE does not see NDRF-targeted alert/message
    ndrf_pull = await client.get("/api/v1/sync/pull", headers={"Authorization": f"Bearer {ndrf['access_token']}"})
    assert ndrf_pull.status_code == 200
    assert len(ndrf_pull.json()["messages"]) == 1
    assert len(ndrf_pull.json()["alerts"]) == 1

    fire_pull = await client.get("/api/v1/sync/pull", headers={"Authorization": f"Bearer {fire['access_token']}"})
    assert fire_pull.status_code == 200
    assert len(fire_pull.json()["messages"]) == 0
    assert len(fire_pull.json()["alerts"]) == 0
