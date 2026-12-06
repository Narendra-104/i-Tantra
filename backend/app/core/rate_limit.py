import time
from collections import defaultdict, deque
from fastapi import Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from app.config import get_settings


class SlidingWindowRateLimiter(BaseHTTPMiddleware):
    def __init__(self, app, max_requests_per_minute: int = 120):
        super().__init__(app)
        self.max_requests = max_requests_per_minute
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def _client_key(self, request: Request) -> str:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            first = forwarded.split(",")[0].strip()
            if first:
                return first
        return request.client.host if request.client else "unknown"

    def _prune_stale_buckets(self, window_start: float) -> None:
        if len(self._hits) <= 1024:
            return
        stale_keys = [ip for ip, dq in self._hits.items() if not dq or dq[-1] < window_start]
        for ip in stale_keys:
            self._hits.pop(ip, None)

    async def dispatch(self, request: Request, call_next):
        if request.url.path.endswith("/health"):
            return await call_next(request)

        settings = get_settings()
        limit = settings.rate_limit_per_minute
        client_ip = self._client_key(request)
        now = time.monotonic()
        window_start = now - 60.0

        self._prune_stale_buckets(window_start)
        bucket = self._hits[client_ip]
        while bucket and bucket[0] < window_start:
            bucket.popleft()

        if len(bucket) >= limit:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Rate limit exceeded. Please retry shortly."},
            )

        bucket.append(now)
        return await call_next(request)
