import os
import tempfile
import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from sqlalchemy.pool import NullPool
from app.db import Base, get_db
from app.main import create_app
from app.services.seed import ensure_seed_data


@pytest_asyncio.fixture
async def test_app_and_engine():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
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
    try:
        yield app, test_engine, test_session_maker
    finally:
        await test_engine.dispose()
        if os.path.exists(db_path):
            os.remove(db_path)


@pytest_asyncio.fixture
async def client(test_app_and_engine):
    app, _, _ = test_app_and_engine
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as ac:
        yield ac


@pytest.fixture
def sync_client():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{db_path}"
    from app.config import get_settings
    get_settings.cache_clear()

    import asyncio
    url = f"sqlite+aiosqlite:///{db_path}"
    test_engine = create_async_engine(url, connect_args={"check_same_thread": False}, poolclass=NullPool)
    test_session_maker = async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)

    async def setup():
        async with test_engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with test_session_maker() as db:
            await ensure_seed_data(db)

    asyncio.run(setup())
    app = create_app()
    app.state.session_maker = test_session_maker

    async def override_get_db():
        async with test_session_maker() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as tc:
        yield tc

    asyncio.run(test_engine.dispose())
    if os.path.exists(db_path):
        try:
            os.remove(db_path)
        except PermissionError:
            pass
