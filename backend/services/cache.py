import json
import time
from typing import Any, Optional
from config import CACHE_TTL_SECONDS

_cache: dict[str, tuple[float, Any]] = {}


def cache_get(key: str) -> Optional[Any]:
    if key in _cache:
        ts, value = _cache[key]
        if time.time() - ts < CACHE_TTL_SECONDS:
            return value
        del _cache[key]
    return None


def cache_set(key: str, value: Any):
    _cache[key] = (time.time(), value)


def cache_delete(key: str):
    _cache.pop(key, None)


def cache_clear():
    _cache.clear()
