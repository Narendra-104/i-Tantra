import os
from functools import lru_cache
from typing import List
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_database_url() -> str:
    if os.getenv("VERCEL"):
        # Vercel serverless filesystem is read-only outside /tmp
        return "sqlite+aiosqlite:////tmp/itantra_hybrid.db"
    return "sqlite+aiosqlite:///./itantra_hybrid_dev.db"


def normalize_database_url(url: str) -> str:
    clean = url.strip()
    if clean.startswith("postgres://"):
        clean = "postgresql+asyncpg://" + clean[len("postgres://"):]
    elif clean.startswith("postgresql://") and "+asyncpg" not in clean:
        clean = "postgresql+asyncpg://" + clean[len("postgresql://"):]

    if clean.startswith("postgresql+asyncpg://"):
        parsed = urlparse(clean)
        params = dict(parse_qsl(parsed.query, keep_blank_values=True))
        changed = False
        if "sslmode" in params:
            sslmode = params.pop("sslmode").lower()
            if sslmode in ("require", "verify-ca", "verify-full") and "ssl" not in params:
                params["ssl"] = "require"
            changed = True
        if "channel_binding" in params:
            params.pop("channel_binding")
            changed = True
        if changed:
            clean = urlunparse(parsed._replace(query=urlencode(params)))
    return clean


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "i-Tantra Hybrid API"
    app_env: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    # Security & JWT
    jwt_secret_key: str = "itantra-dev-only-secret-change-in-production-32chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    cookie_secure: bool = bool(os.getenv("VERCEL"))
    cookie_samesite: str = "lax"
    rate_limit_per_minute: int = 120

    # CORS
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database: uses PostgreSQL if DATABASE_URL env is set, else local/tmp async SQLite
    database_url: str = _default_database_url()

    # Redis (optional for multi-instance WS pub/sub)
    redis_url: str = ""

    # AI module (optional)
    ai_provider: str = "mock"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    # Firebase Admin (optional)
    firebase_credentials_path: str = ""

    @property
    def normalized_database_url(self) -> str:
        return normalize_database_url(self.database_url)

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
