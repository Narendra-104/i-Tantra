import time
from collections import defaultdict, deque
from fastapi import Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from app.config import get_settings


_AUTH_SENSITIVE_PATHS = (
    "/api/v1/auth/login",
    "/api/v1/auth/register",
    "/api/v1/auth/refresh",
)


class SlidingWindowRateLimiter(BaseHTTPMiddleware):
    def __init__(self, app, max_requests_per_minute: int = 120):
        super().__init__(app)
        self.max_requests = max_requests_per_minute
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._auth_hits: dict[str, deque[float]] = defaultdict(deque)

    def _client_key(self, request: Request) -> str:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            first = forwarded.split(",")[0].strip()
            if first:
                return first
        return request.client.host if request.client else "unknown"

    def _prune_stale_buckets(self, store: dict[str, deque[float]], window_start: float) -> None:
        if len(store) <= 1024:
            return
        stale_keys = [ip for ip, dq in store.items() if not dq or dq[-1] < window_start]
        for ip in stale_keys:
            store.pop(ip, None)

    def _allow(self, store: dict[str, deque[float]], key: str, limit: int, now: float, window_start: float) -> bool:
        self._prune_stale_buckets(store, window_start)
        bucket = store[key]
        while bucket and bucket[0] < window_start:
            bucket.popleft()
        if len(bucket) >= limit:
            return False
        bucket.append(now)
        return True

    async def dispatch(self, request: Request, call_next):
        if request.url.path.endswith("/health"):
            return await call_next(request)

        settings = get_settings()
        limit = settings.rate_limit_per_minute
        client_ip = self._client_key(request)
        now = time.monotonic()
        window_start = now - 60.0

        if request.url.path in _AUTH_SENSITIVE_PATHS:
            auth_limit = min(limit, 20)
            if not self._allow(self._auth_hits, client_ip, auth_limit, now, window_start):
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={"detail": "Too many authentication attempts. Please retry shortly."},
                )

        if not self._allow(self._hits, client_ip, limit, now, window_start):
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Rate limit exceeded. Please retry shortly."},
            )

        return await call_next(request)
