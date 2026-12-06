import uuid


def _reg_sync(sync_client, username: str, role: str = "USER", dept: str | None = None):
    res = sync_client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "full_name": username,
            "password": "Password123!",
            "role": role,
            "department_id": dept,
            "platform": "WEB",
        },
    )
    assert res.status_code == 201
    return res.json()


def test_websocket_android_to_web_realtime_and_ack(sync_client):
    android_user = _reg_sync(sync_client, "android_sender")
    web_user = _reg_sync(sync_client, "web_receiver")

    with sync_client.websocket_connect(f"/api/v1/ws?token={web_user['access_token']}") as ws_web:
        est_web = ws_web.receive_json()
        assert est_web["event"] == "connection.established"

        with sync_client.websocket_connect(f"/api/v1/ws?token={android_user['access_token']}") as ws_android:
            est_and = ws_android.receive_json()
            assert est_and["event"] == "connection.established"

            # Drain user.online broadcast on web socket
            online_evt = ws_web.receive_json()
            assert online_evt["event"] == "user.online"

            idem = str(uuid.uuid4())
            ws_android.send_json(
                {
                    "event": "message.send",
                    "payload": {
                        "idempotency_key": idem,
                        "receiver_id": web_user["user"]["id"],
                        "content": "Live SOS check from Android to Web",
                        "priority": "URGENT",
                        "language": "en",
                    },
                }
            )

            # Android receives server ACK and echo
            evt1 = ws_android.receive_json()
            evt2 = ws_android.receive_json()
            events_and = {evt1["event"], evt2["event"]}
            assert "message.ack" in events_and
            assert "message.received" in events_and

            # Web receives real-time message
            web_msg_evt = ws_web.receive_json()
            assert web_msg_evt["event"] == "message.received"
            msg_id = web_msg_evt["message"]["id"]
            assert web_msg_evt["message"]["content"] == "Live SOS check from Android to Web"

            # Web sends delivery confirmation
            ws_web.send_json({"event": "message.delivered", "message_id": msg_id})
            deliv_evt = ws_android.receive_json()
            assert deliv_evt["event"] == "message.delivered"
            assert deliv_evt["message_id"] == msg_id
