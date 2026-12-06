from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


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
    cookie_secure: bool = False
    cookie_samesite: str = "lax"
    rate_limit_per_minute: int = 120

    # CORS
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database (defaults to local async SQLite only if DATABASE_URL env is unset in dev;
    # .env.example & docker-compose.yml use PostgreSQL asyncpg)
    database_url: str = "sqlite+aiosqlite:///./itantra_hybrid_dev.db"

    # Redis (optional for multi-instance WS pub/sub)
    redis_url: str = ""

    # AI module (optional)
    ai_provider: str = "mock"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    # Firebase Admin (optional)
    firebase_credentials_path: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
