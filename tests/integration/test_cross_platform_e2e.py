"""
End-to-End Cross-Platform Integration & Latency Verification Suite
Boots a real Uvicorn FastAPI + WebSocket server on localhost and tests
real TCP HTTP + WebSocket clients simulating Android A, Android B, Web A, Web B, and NDRF Dept.
"""
import asyncio
import json
import os
import socket
import sys
import tempfile
import threading
import time
import uuid

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "backend"))
sys.path.insert(0, BACKEND_DIR)


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


async def run_live_e2e():
    import httpx
    import uvicorn
    import websockets
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
    from sqlalchemy.pool import NullPool

    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{db_path}"

    from app.config import get_settings
    get_settings.cache_clear()

    from app.db import Base, get_db
    from app.main import create_app
    from app.services.seed import ensure_seed_data

    url = f"sqlite+aiosqlite:///{db_path}"
    test_engine = create_async_engine(url, connect_args={"check_same_thread": False}, poolclass=NullPool)
    test_session_maker = async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with test_session_maker() as db:
        await ensure_seed_data(db)

    app = create_app()
    app.state.session_maker = test_session_maker

    async def override_get_db():
        async with test_session_maker() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    port = _free_port()
    config = uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    base_http = f"http://127.0.0.1:{port}/api/v1"
    base_ws = f"ws://127.0.0.1:{port}/api/v1/ws"

    # Wait for server ready
    async with httpx.AsyncClient(base_url=base_http, timeout=10.0) as client:
        for _ in range(30):
            try:
                r = await client.get("/health")
                if r.status_code == 200:
                    break
            except Exception:
                await asyncio.sleep(0.1)

        timings_ms: dict[str, float] = {}

        t0 = time.perf_counter()
        h = await client.get("/health")
        assert h.status_code == 200
        timings_ms["health_ms"] = round((time.perf_counter() - t0) * 1000, 2)

        async def reg(uname: str, role: str = "USER", dept: str | None = None, platform: str = "ANDROID"):
            r = await client.post(
                "/auth/register",
                json={
                    "username": uname,
                    "full_name": uname.replace("_", " ").title(),
                    "password": "StrongPassword!123",
                    "role": role,
                    "department_id": dept,
                    "platform": platform,
                    "device_identifier": f"DEV-{uname}",
                },
            )
            assert r.status_code == 201, r.text
            return r.json()

        t0 = time.perf_counter()
        android_a = await reg("android_a", platform="ANDROID")
        timings_ms["register_argon2_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        android_b = await reg("android_b", platform="ANDROID")
        web_a = await reg("web_a", platform="WEB")
        web_b = await reg("web_b", platform="WEB")
        ndrf_web = await reg("ndrf_cmd", role="DEPARTMENT", dept="NDRF", platform="WEB")

        async def recv_until(ws, expected_event: str) -> dict:
            for _ in range(30):
                raw = await asyncio.wait_for(ws.recv(), timeout=5.0)
                msg = json.loads(raw)
                if msg.get("event") == expected_event:
                    return msg
            raise AssertionError(f"Timed out waiting for {expected_event}")

        async with (
            websockets.connect(f"{base_ws}?token={android_a['access_token']}") as ws_aa,
            websockets.connect(f"{base_ws}?token={android_b['access_token']}") as ws_ab,
            websockets.connect(f"{base_ws}?token={web_a['access_token']}") as ws_wa,
            websockets.connect(f"{base_ws}?token={web_b['access_token']}") as ws_wb,
            websockets.connect(f"{base_ws}?token={ndrf_web['access_token']}") as ws_ndrf,
        ):
            for ws in (ws_aa, ws_ab, ws_wa, ws_wb, ws_ndrf):
                await recv_until(ws, "connection.established")

            # Test 1: Android A -> Android B (Internet)
            t0 = time.perf_counter()
            await ws_aa.send(json.dumps({
                "event": "message.send",
                "payload": {
                    "idempotency_key": str(uuid.uuid4()),
                    "receiver_id": android_b["user"]["id"],
                    "content": "Cross-network Android-to-Android check",
                    "priority": "NORMAL",
                    "language": "en",
                },
            }))
            ack_aa = await recv_until(ws_aa, "message.ack")
            msg_ab = await recv_until(ws_ab, "message.received")
            timings_ms["ws_android_to_android_ms"] = round((time.perf_counter() - t0) * 1000, 2)
            assert msg_ab["message"]["id"] == ack_aa["message_id"]

            # Test 2: Android A -> Web B
            t0 = time.perf_counter()
            await ws_aa.send(json.dumps({
                "event": "message.send",
                "payload": {
                    "idempotency_key": str(uuid.uuid4()),
                    "receiver_id": web_b["user"]["id"],
                    "content": "Android-to-Web check",
                    "priority": "URGENT",
                    "language": "hi",
                },
            }))
            await recv_until(ws_aa, "message.ack")
            msg_wb = await recv_until(ws_wb, "message.received")
            timings_ms["ws_android_to_web_ms"] = round((time.perf_counter() - t0) * 1000, 2)
            assert msg_wb["message"]["content"] == "Android-to-Web check"

            # Test 3: Web A -> Android B
            await ws_wa.send(json.dumps({
                "event": "message.send",
                "payload": {
                    "idempotency_key": str(uuid.uuid4()),
                    "receiver_id": android_b["user"]["id"],
                    "content": "Web-to-Android dispatch",
                    "priority": "NORMAL",
                    "language": "mr",
                },
            }))
            await recv_until(ws_wa, "message.ack")
            msg_ab2 = await recv_until(ws_ab, "message.received")
            assert msg_ab2["message"]["content"] == "Web-to-Android dispatch"

            # Test 4: Web A -> Web B
            await ws_wa.send(json.dumps({
                "event": "message.send",
                "payload": {
                    "idempotency_key": str(uuid.uuid4()),
                    "receiver_id": web_b["user"]["id"],
                    "content": "Web-to-Web relay",
                    "priority": "NORMAL",
                    "language": "en",
                },
            }))
            await recv_until(ws_wa, "message.ack")
            msg_wb2 = await recv_until(ws_wb, "message.received")
            assert msg_wb2["message"]["content"] == "Web-to-Web relay"

            # Delivery ACK from Web B -> Android A
            await ws_wb.send(json.dumps({"event": "message.delivered", "message_id": msg_wb["message"]["id"]}))
            deliv = await recv_until(ws_aa, "message.delivered")
            assert deliv["message_id"] == msg_wb["message"]["id"]

            # Test 5: SOS Android A -> NDRF Web Desk + ACK
            t0 = time.perf_counter()
            sos_res = await client.post(
                "/sos",
                headers={"Authorization": f"Bearer {android_a['access_token']}"},
                json={
                    "target_department_id": "NDRF",
                    "emergency_type": "FLOOD_RESCUE",
                    "description": "3 stranded near sector 9 bridge",
                    "severity": "CRITICAL",
                    "location": {"latitude": 28.5912, "longitude": 77.2489, "accuracy_meters": 5.0},
                },
            )
            assert sos_res.status_code == 201
            sos_evt = await recv_until(ws_ndrf, "sos.created")
            timings_ms["sos_dispatch_ms"] = round((time.perf_counter() - t0) * 1000, 2)
            assert sos_evt["alert"]["id"] == sos_res.json()["id"]

            upd = await client.patch(
                f"/sos/{sos_res.json()['id']}",
                headers={"Authorization": f"Bearer {ndrf_web['access_token']}"},
                json={"status": "ACKNOWLEDGED"},
            )
            assert upd.status_code == 200
            assert upd.json()["status"] == "ACKNOWLEDGED"

            # Test 6: Offline Sync Push Batch (10 messages) + Duplicate Prevention
            batch = [
                {
                    "idempotency_key": str(uuid.uuid4()),
                    "department_id": "NDRF",
                    "content": f"Queued offline packet #{i}",
                    "priority": "NORMAL",
                    "language": "en",
                }
                for i in range(10)
            ]
            t0 = time.perf_counter()
            sync_res = await client.post(
                "/sync/push",
                headers={"Authorization": f"Bearer {android_a['access_token']}"},
                json={"messages": batch},
            )
            assert sync_res.status_code == 200
            timings_ms["sync_push_10_msgs_ms"] = round((time.perf_counter() - t0) * 1000, 2)
            assert len(sync_res.json()["accepted"]) == 10

            dup_res = await client.post(
                "/sync/push",
                headers={"Authorization": f"Bearer {android_a['access_token']}"},
                json={"messages": batch},
            )
            assert dup_res.status_code == 200
            assert all(item["duplicate"] is True for item in dup_res.json()["accepted"])

    server.should_exit = True
    thread.join(timeout=3.0)
    await test_engine.dispose()
    if os.path.exists(db_path):
        try:
            os.remove(db_path)
        except PermissionError:
            pass

    print("E2E_INTEGRATION_PASS", json.dumps(timings_ms))


if __name__ == "__main__":
    asyncio.run(run_live_e2e())
