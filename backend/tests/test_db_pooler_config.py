from pathlib import Path
from sqlalchemy.pool import NullPool
from app.db import _engine_kwargs


def test_sqlite_engine_kwargs(monkeypatch):
    monkeypatch.delenv("VERCEL", raising=False)
    kw = _engine_kwargs("sqlite+aiosqlite:///./itantra_hybrid_dev.db")
    assert kw["connect_args"] == {"check_same_thread": False}
    assert "poolclass" not in kw
    assert "pool_size" not in kw


def test_persistent_direct_postgres_retains_pooling(monkeypatch):
    monkeypatch.delenv("VERCEL", raising=False)
    kw = _engine_kwargs("postgresql+asyncpg://user:pass@db.example.com:5432/itantra?ssl=require")
    assert kw["pool_pre_ping"] is True
    assert kw["pool_size"] == 5
    assert kw["max_overflow"] == 10
    assert "poolclass" not in kw
    assert "connect_args" not in kw


def test_supabase_pooler_sets_statement_cache_zero_and_retains_pool_on_asgi(monkeypatch):
    monkeypatch.delenv("VERCEL", raising=False)
    kw_session = _engine_kwargs(
        "postgresql+asyncpg://postgres.demo:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?ssl=require"
    )
    assert kw_session["connect_args"] == {"statement_cache_size": 0}
    assert kw_session["pool_size"] == 5
    assert kw_session["max_overflow"] == 10
    assert "poolclass" not in kw_session

    kw_pgbouncer_port = _engine_kwargs("postgresql+asyncpg://user:pass@pgbouncer.internal:6543/postgres?ssl=require")
    assert kw_pgbouncer_port["connect_args"] == {"statement_cache_size": 0}


def test_vercel_serverless_uses_nullpool(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    kw_direct = _engine_kwargs("postgresql+asyncpg://user:pass@db.example.com:5432/itantra?ssl=require")
    assert kw_direct["poolclass"] is NullPool
    assert "pool_size" not in kw_direct
    assert "connect_args" not in kw_direct

    kw_supabase = _engine_kwargs(
        "postgresql+asyncpg://postgres.demo:pass@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?ssl=require"
    )
    assert kw_supabase["poolclass"] is NullPool
    assert kw_supabase["connect_args"] == {"statement_cache_size": 0}


def test_render_deployment_config_and_python_version():
    root = Path(__file__).resolve().parents[2]
    assert (root / ".python-version").read_text(encoding="utf-8").strip() == "3.13"
    assert (root / "backend" / ".python-version").read_text(encoding="utf-8").strip() == "3.13"

    render_yaml = (root / "render.yaml").read_text(encoding="utf-8")
    assert "rootDir: backend" in render_yaml
    assert "buildCommand: pip install -r requirements.txt" in render_yaml
    assert "startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT" in render_yaml
    assert "healthCheckPath: /api/v1/health" in render_yaml
    assert "app.main:app" in render_yaml

