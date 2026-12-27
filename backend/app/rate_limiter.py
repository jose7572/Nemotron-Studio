import time
import asyncio
from collections import defaultdict
from typing import Dict, Tuple
from fastapi import Request, HTTPException, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from app.config import settings
from app.database import AsyncSessionLocal
from app.models import RateLimitLog
from sqlalchemy import select, func
from datetime import datetime, timedelta


class TokenBucketRateLimiter:
    def __init__(self, rpm: int = 20):
        self.rpm = rpm
        self.tokens: Dict[str, Tuple[float, float]] = defaultdict(lambda: (rpm, time.time()))
        self.lock = asyncio.Lock()
    
    async def consume(self, key: str, tokens: int = 1) -> bool:
        async with self.lock:
            current_tokens, last_refill = self.tokens[key]
            now = time.time()
            
            # Refill tokens based on time passed
            elapsed = now - last_refill
            refill_amount = elapsed * (self.rpm / 60.0)
            current_tokens = min(self.rpm, current_tokens + refill_amount)
            
            if current_tokens >= tokens:
                self.tokens[key] = (current_tokens - tokens, now)
                return True
            
            self.tokens[key] = (current_tokens, now)
            return False
    
    async def get_wait_time(self, key: str) -> float:
        current_tokens, last_refill = self.tokens[key]
        if current_tokens >= 1:
            return 0.0
        # Time needed to accumulate 1 token
        tokens_needed = 1 - current_tokens
        return tokens_needed * (60.0 / self.rpm)


rate_limiter = TokenBucketRateLimiter(settings.GLOBAL_RPM_LIMIT)


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        # Skip rate limiting for auth endpoints and static files
        if request.url.path.startswith("/api/auth") or request.url.path.startswith("/static"):
            return await call_next(request)
        
        # Get client identifier (IP or user ID)
        client_ip = request.client.host if request.client else "unknown"
        user_id = getattr(request.state, "user_id", None)
        rate_limit_key = f"user:{user_id}" if user_id else f"ip:{client_ip}"
        
        # Check rate limit
        if not await rate_limiter.consume(rate_limit_key):
            wait_time = await rate_limiter.get_wait_time(rate_limit_key)
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": f"Rate limit exceeded. Try again in {wait_time:.1f} seconds."},
                headers={"Retry-After": str(int(wait_time) + 1)}
            )
        
        response = await call_next(request)
        return response


async def log_rate_limit_request(endpoint: str, user_id: int = None):
    """Log rate limit request to database for monitoring"""
    async with AsyncSessionLocal() as db:
        window_start = datetime.utcnow().replace(second=0, microsecond=0)
        result = await db.execute(
            select(RateLimitLog).where(
                RateLimitLog.endpoint == endpoint,
                RateLimitLog.user_id == user_id,
                RateLimitLog.window_start == window_start
            )
        )
        log = result.scalar_one_or_none()
        
        if log:
            log.request_count += 1
        else:
            log = RateLimitLog(
                endpoint=endpoint,
                user_id=user_id,
                window_start=window_start,
                request_count=1
            )
            db.add(log)
        
        await db.commit()