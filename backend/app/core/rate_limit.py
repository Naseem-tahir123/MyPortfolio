"""In-memory sliding-window rate limiter.

Limitations (acceptable for a single personal site):
- State lives in this process only. It resets on restart and is not shared
  between workers or instances, so N workers allow up to N times the limit.
- Keys are client IPs from request.client.host. Behind a reverse proxy, run
  uvicorn with --proxy-headers and --forwarded-allow-ips set to the proxy's
  address, or every client shares the proxy's IP.
"""

import math
import threading
import time
from collections import defaultdict, deque


class SlidingWindowLimiter:
    def __init__(self, max_events: int, window_seconds: float):
        self.max_events = max_events
        self.window_seconds = window_seconds
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> deque[float]:
        events = self._events[key]
        cutoff = now - self.window_seconds
        while events and events[0] <= cutoff:
            events.popleft()
        if not events:
            # Drop empty keys so memory does not grow with every IP ever seen.
            del self._events[key]
            return deque()
        return events

    def retry_after(self, key: str) -> int | None:
        """Seconds until the key may try again, or None if it is not limited."""
        now = time.monotonic()
        with self._lock:
            events = self._prune(key, now)
            if len(events) < self.max_events:
                return None
            return max(1, math.ceil(events[0] + self.window_seconds - now))

    def hit(self, key: str) -> None:
        with self._lock:
            self._events[key].append(time.monotonic())

    def reset(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)


# 5 failed admin logins per IP per 15 minutes.
login_limiter = SlidingWindowLimiter(max_events=5, window_seconds=15 * 60)

# Public /chat endpoint: 10 requests per IP per hour and 50 per IP per day.
chat_hourly_limiter = SlidingWindowLimiter(max_events=10, window_seconds=60 * 60)
chat_daily_limiter = SlidingWindowLimiter(max_events=50, window_seconds=24 * 60 * 60)
CHAT_LIMITERS = (chat_hourly_limiter, chat_daily_limiter)


def check_and_hit(limiters: tuple[SlidingWindowLimiter, ...], key: str) -> int | None:
    """Record one event on every limiter, unless any of them is full.

    Returns the Retry-After seconds (the longest wait among full limiters)
    when blocked, otherwise None. Blocked requests are not recorded, so
    retrying while limited does not extend the wait.
    """
    waits = [w for w in (lim.retry_after(key) for lim in limiters) if w is not None]
    if waits:
        return max(waits)
    for lim in limiters:
        lim.hit(key)
    return None
