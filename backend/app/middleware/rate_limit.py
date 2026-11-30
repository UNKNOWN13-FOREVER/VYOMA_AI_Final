import time
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class InMemoryRateLimiter:
    """Sliding-window in-memory rate limiter keyed by client IP + route bucket."""

    def __init__(self) -> None:
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, window_seconds: int = 60) -> None:
        now = time.monotonic()
        bucket = self._buckets[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please wait a moment before trying again.",
            )
        bucket.append(now)


rate_limiter = InMemoryRateLimiter()


async def enforce_general_rate_limit(request: Request) -> None:
    settings = get_settings()
    if settings.APP_ENV == "test":
        return
    client_host = request.client.host if request.client else "unknown"
    rate_limiter.check(
        f"general:{client_host}",
        limit=settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
        window_seconds=60,
    )


async def enforce_ai_rate_limit(request: Request) -> None:
    settings = get_settings()
    if settings.APP_ENV == "test":
        return
    client_host = request.client.host if request.client else "unknown"
    rate_limiter.check(
        f"ai:{client_host}",
        limit=settings.AI_RATE_LIMIT_PER_MINUTE,
        window_seconds=60,
    )
