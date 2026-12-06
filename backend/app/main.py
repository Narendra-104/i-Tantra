from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.router import api_router
from app.config import get_settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.db import AsyncSessionLocal, ensure_db_initialized


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not hasattr(app.state, "session_maker"):
        app.state.session_maker = AsyncSessionLocal
        await ensure_db_initialized()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Unified Android + Web + Mesh Emergency Communication API",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=r"https://.*\.vercel\.app|http://localhost:\d+|http://127\.0\.0\.1:\d+",
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-CSRF-Token"],
    )
    app.add_middleware(SlidingWindowRateLimiter, max_requests_per_minute=settings.rate_limit_per_minute)
    app.include_router(api_router, prefix=settings.api_v1_prefix)
    return app


app = create_app()
