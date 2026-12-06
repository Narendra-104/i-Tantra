from fastapi import APIRouter
from app.api.v1 import (
    auth,
    conversations,
    departments,
    devices,
    health,
    location,
    messages,
    notifications,
    sos,
    synchronization,
    users,
)
from app.websocket import ws_routes

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(departments.router)
api_router.include_router(devices.router)
api_router.include_router(conversations.router)
api_router.include_router(messages.router)
api_router.include_router(sos.router)
api_router.include_router(location.router)
api_router.include_router(synchronization.router)
api_router.include_router(notifications.router)
api_router.include_router(ws_routes.router)
