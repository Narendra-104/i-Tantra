import asyncio
import json
import logging
from collections import defaultdict
from dataclasses import dataclass
from typing import Any, Optional
from fastapi import WebSocket

logger = logging.getLogger("itantra.ws")


@dataclass
class ConnectedClient:
    websocket: WebSocket
    user_id: str
    role: str
    department_id: Optional[str]
    device_id: Optional[str]


class ConnectionManager:
    """
    Manages authenticated WebSocket connections per user and department channel.
    """

    def __init__(self) -> None:
        self._user_connections: dict[str, list[ConnectedClient]] = defaultdict(list)
        self._department_users: dict[str, set[str]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect(
        self,
        websocket: WebSocket,
        user_id: str,
        role: str,
        department_id: Optional[str],
        device_id: Optional[str],
    ) -> ConnectedClient:
        await websocket.accept()
        client = ConnectedClient(
            websocket=websocket,
            user_id=user_id,
            role=role,
            department_id=department_id,
            device_id=device_id,
        )
        async with self._lock:
            self._user_connections[user_id].append(client)
            if role == "DEPARTMENT" and department_id:
                self._department_users[department_id].add(user_id)
        return client

    async def disconnect(self, client: ConnectedClient) -> bool:
        """Remove client; returns True if user now has zero active connections."""
        async with self._lock:
            conns = self._user_connections.get(client.user_id, [])
            if client in conns:
                conns.remove(client)
            is_now_offline = len(conns) == 0
            if is_now_offline:
                self._user_connections.pop(client.user_id, None)
                if client.department_id and client.user_id in self._department_users.get(client.department_id, set()):
                    self._department_users[client.department_id].discard(client.user_id)
            return is_now_offline

    def is_user_online(self, user_id: str) -> bool:
        return bool(self._user_connections.get(user_id))

    def online_user_ids(self) -> list[str]:
        return list(self._user_connections.keys())

    async def send_to_user(self, user_id: str, payload: dict[str, Any]) -> int:
        clients = list(self._user_connections.get(user_id, []))
        delivered = 0
        raw = json.dumps(payload, default=str)
        for client in clients:
            try:
                await client.websocket.send_text(raw)
                delivered += 1
            except Exception as exc:
                logger.debug("WS send failed to user %s: %s", user_id, exc)
        return delivered

    async def send_to_department(self, department_id: str, payload: dict[str, Any], exclude_user_id: Optional[str] = None) -> int:
        user_ids = list(self._department_users.get(department_id, set()))
        total = 0
        for uid in user_ids:
            if exclude_user_id and uid == exclude_user_id:
                continue
            total += await self.send_to_user(uid, payload)
        return total

    async def broadcast_all(self, payload: dict[str, Any], exclude_user_id: Optional[str] = None) -> int:
        user_ids = list(self._user_connections.keys())
        total = 0
        for uid in user_ids:
            if exclude_user_id and uid == exclude_user_id:
                continue
            total += await self.send_to_user(uid, payload)
        return total


ws_manager = ConnectionManager()
