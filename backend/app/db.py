import asyncio
import os
from collections.abc import AsyncGenerator
from urllib.parse import urlparse
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool
from app.config import get_settings


class Base(DeclarativeBase):
    pass


def _engine_kwargs(url: str) -> dict:
    kwargs: dict = {"echo": False, "future": True}
    if url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    else:
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower()
        try:
            port = parsed.port
        except ValueError:
            port = None
        if host.endswith(".pooler.supabase.com") or host == "pooler.supabase.com" or port == 6543:
            # Required for PgBouncer / Supabase Pooler compatibility with asyncpg
            kwargs["connect_args"] = {"statement_cache_size": 0}
        if os.getenv("VERCEL"):
            kwargs["poolclass"] = NullPool
        else:
            kwargs["pool_pre_ping"] = True
            kwargs["pool_size"] = 5
            kwargs["max_overflow"] = 10
    return kwargs


def _make_engine(url: str) -> AsyncEngine:
    return create_async_engine(url, **_engine_kwargs(url))


settings = get_settings()
engine = _make_engine(settings.normalized_database_url)
AsyncSessionLocal = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

_db_initialized = False
_db_init_lock = asyncio.Lock()


async def ensure_db_initialized() -> None:
    global _db_initialized
    if _db_initialized:
        return
    async with _db_init_lock:
        if _db_initialized:
            return
        from app.services.seed import ensure_seed_data

        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with AsyncSessionLocal() as db:
            await ensure_seed_data(db)
        _db_initialized = True


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    await ensure_db_initialized()
    async with AsyncSessionLocal() as session:
        yield session
