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
            "platform": "ANDROID",
        },
    )
    assert res.status_code == 201
    return res.json()


@pytest.mark.asyncio
async def test_sos_lifecycle_and_location_privacy(client):
    citizen = await _register(client, "sos_sender")
    medical = await _register(client, "med_responder", role="DEPARTMENT", dept="MEDICAL")
    other_user = await _register(client, "nosy_user", role="USER")

    sos = await client.post(
        "/api/v1/sos",
        headers={"Authorization": f"Bearer {citizen['access_token']}"},
        json={
            "target_department_id": "MEDICAL",
            "emergency_type": "MEDICAL_TRAUMA",
            "description": "Ambulance needed on NH-48",
            "severity": "CRITICAL",
            "language": "en",
            "location": {"latitude": 28.5672, "longitude": 77.2100, "accuracy_meters": 8.5},
        },
    )
    assert sos.status_code == 201
    alert_id = sos.json()["id"]
    assert sos.json()["status"] == "ACTIVE"

    # Non-medical user cannot acknowledge medical SOS
    deny_ack = await client.patch(
        f"/api/v1/sos/{alert_id}",
        headers={"Authorization": f"Bearer {other_user['access_token']}"},
        json={"status": "ACKNOWLEDGED"},
    )
    assert deny_ack.status_code == 403

    # Medical responder acknowledges SOS
    ack = await client.patch(
        f"/api/v1/sos/{alert_id}",
        headers={"Authorization": f"Bearer {medical['access_token']}"},
        json={"status": "ACKNOWLEDGED"},
    )
    assert ack.status_code == 200
    assert ack.json()["status"] == "ACKNOWLEDGED"

    # Location sharing authorized only for target department
    loc = await client.post(
        "/api/v1/location",
        headers={"Authorization": f"Bearer {citizen['access_token']}"},
        json={
            "latitude": 28.5672,
            "longitude": 77.2100,
            "accuracy_meters": 6.0,
            "is_emergency": False,
            "shared_with_department_id": "MEDICAL",
        },
    )
    assert loc.status_code == 201

    med_loc = await client.get(
        f"/api/v1/location/{citizen['user']['id']}",
        headers={"Authorization": f"Bearer {medical['access_token']}"},
    )
    assert med_loc.status_code == 200
    assert len(med_loc.json()) == 1

    nosy_loc = await client.get(
        f"/api/v1/location/{citizen['user']['id']}",
        headers={"Authorization": f"Bearer {other_user['access_token']}"},
    )
    assert nosy_loc.status_code == 403
