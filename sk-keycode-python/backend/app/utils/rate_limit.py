"""Thread-safe in-memory rate limiting helpers for Flask blueprints."""

from functools import wraps
import threading
import time
from typing import Callable, Dict, Optional, Tuple
from flask import jsonify, request


def get_client_ip() -> str:
    forwarded = request.headers.get("X-Forwarded-For", "")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    return (request.remote_addr or "unknown").strip()


class SlidingWindowLimiter:
    """In-memory per-IP + optional per-target request counter."""

    def __init__(
        self,
        key_prefix: str,
        window_seconds: int,
        max_per_ip: int,
        max_per_target: Optional[int] = None,
        target_fn: Optional[Callable[[], str]] = None,
        message: str = "Too many requests. Please try again later.",
    ) -> None:
        self.key_prefix = key_prefix
        self.window_seconds = window_seconds
        self.max_per_ip = max_per_ip
        self.max_per_target = max_per_target
        self.target_fn = target_fn
        self.message = message
        self._buckets: Dict[str, Tuple[int, float]] = {}
        self._lock = threading.Lock()

    def _increment(self, bucket_key: str, now: float) -> int:
        count, reset_at = self._buckets.get(bucket_key, (0, 0.0))
        if reset_at <= now:
            count = 0
            reset_at = now + self.window_seconds
        count += 1
        self._buckets[bucket_key] = (count, reset_at)
        return count

    def check_and_increment(self) -> bool:
        now = time.monotonic()
        ip = get_client_ip()
        with self._lock:
            if len(self._buckets) > 3000:
                expired = [k for k, (_, reset_at) in self._buckets.items() if reset_at <= now]
                for k in expired:
                    del self._buckets[k]

            ip_count = self._increment(f"{self.key_prefix}:ip:{ip}", now)
            if ip_count > self.max_per_ip:
                return False

            if self.max_per_target is not None and self.target_fn is not None:
                target_val = (self.target_fn() or "anon").strip().lower()
                target_count = self._increment(f"{self.key_prefix}:t:{ip}:{target_val}", now)
                if target_count > self.max_per_target:
                    return False

            return True

    def decorator(self) -> Callable:
        def wrapper(fn: Callable) -> Callable:
            @wraps(fn)
            def inner(*args, **kwargs):
                if not self.check_and_increment():
                    return jsonify({"error": self.message}), 429
                return fn(*args, **kwargs)

            return inner

        return wrapper
