"""
Production-grade Redis Caching Layer with O(1) Versioned Namespace Invalidation.

How invalidation works (no blocking `KEYS *` scans):
- Every cache domain (`catalog`, `products`, `ratings`, `reviews:<pid>`, `dashboard`, `traffic`, `shipping`)
  has an atomic integer version counter in Redis (`{PREFIX}:ver:{namespace}`), plus a global epoch (`__global__`).
- Every cached payload key embeds `{global_ver}:{ns_ver}:{payload_hash}`.
- Invalidating a namespace (or multiple namespaces) executes a single pipelined `INCR` (O(1), atomic, race-free).
  Old keys become immediately unreachable and expire naturally via TTL + Redis `allkeys-lru`.
- Fail-open design: if Redis is temporarily unavailable, endpoints transparently query PostgreSQL with a short
  reconnect backoff so the store never goes down.
"""

import hashlib
import json
import time
from typing import Any

from .config import CACHE_ENABLED, CACHE_PREFIX, REDIS_URL

try:
    import redis
    from redis.exceptions import RedisError
except Exception:  # pragma: no cover
    redis = None  # type: ignore
    RedisError = Exception  # type: ignore

_client: "redis.Redis | None" = None
_retry_after: float = 0.0
_RETRY_COOLDOWN_SEC = 10.0


def _ver_key(ns: str) -> str:
    return f"{CACHE_PREFIX}:ver:{ns}"


def _stat_key(name: str) -> str:
    return f"{CACHE_PREFIX}:stats:{name}"


def init_cache() -> bool:
    """Initialize Redis connection pool on application startup."""
    global _client, _retry_after
    if not CACHE_ENABLED or redis is None or not REDIS_URL:
        _client = None
        return False
    try:
        client = redis.Redis.from_url(
            REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=1.5,
            socket_timeout=1.5,
            health_check_interval=30,
        )
        client.ping()
        _client = client
        _retry_after = 0.0
        return True
    except Exception:
        _client = None
        _retry_after = time.monotonic() + _RETRY_COOLDOWN_SEC
        return False


def close_cache() -> None:
    global _client
    if _client is not None:
        try:
            _client.close()
        except Exception:
            pass
        _client = None


def _get_client() -> "redis.Redis | None":
    global _client, _retry_after
    if not CACHE_ENABLED or redis is None or not REDIS_URL:
        return None
    if _client is not None:
        return _client
    now = time.monotonic()
    if now < _retry_after:
        return None
    init_cache()
    return _client


def _handle_redis_error() -> None:
    global _client, _retry_after
    _client = None
    _retry_after = time.monotonic() + _RETRY_COOLDOWN_SEC


def hash_params(params: Any) -> str:
    raw = json.dumps(params, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]


def _get_versions(client: "redis.Redis", namespaces: tuple[str, ...]) -> list[str]:
    keys = [_ver_key("__global__"), *(_ver_key(ns) for ns in namespaces)]
    vals = client.mget(keys)
    return [str(v or "1") for v in vals]


def cache_get(namespace: str, identifier: str = "default", extra_namespaces: tuple[str, ...] = ()) -> tuple[Any | None, bool]:
    """
    Fetch JSON-deserialized value from Redis.
    Returns (value, hit_bool). If Redis is offline or disabled, returns (None, False).
    """
    client = _get_client()
    if client is None:
        return None, False
    try:
        all_ns = (namespace, *extra_namespaces)
        vers = _get_versions(client, all_ns)
        ver_tag = ".".join(vers)
        full_key = f"{CACHE_PREFIX}:data:{namespace}:{ver_tag}:{identifier}"
        raw = client.get(full_key)
        if raw is None:
            client.incr(_stat_key("misses"))
            return None, False
        client.incr(_stat_key("hits"))
        return json.loads(raw), True
    except RedisError:
        _handle_redis_error()
        return None, False
    except Exception:
        return None, False


def cache_set(
    namespace: str,
    value: Any,
    ttl: int,
    identifier: str = "default",
    extra_namespaces: tuple[str, ...] = (),
) -> bool:
    client = _get_client()
    if client is None or ttl <= 0:
        return False
    try:
        all_ns = (namespace, *extra_namespaces)
        vers = _get_versions(client, all_ns)
        ver_tag = ".".join(vers)
        full_key = f"{CACHE_PREFIX}:data:{namespace}:{ver_tag}:{identifier}"
        payload = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
        client.setex(full_key, int(ttl), payload)
        return True
    except RedisError:
        _handle_redis_error()
        return False
    except Exception:
        return False


def bump_namespaces(*namespaces: str) -> bool:
    """Atomically invalidate one or more cache namespaces via pipelined INCR (O(1), non-blocking)."""
    client = _get_client()
    if client is None or not namespaces:
        return False
    try:
        pipe = client.pipeline(transaction=False)
        for ns in set(namespaces):
            pipe.incr(_ver_key(ns))
        pipe.incr(_stat_key("invalidations"))
        pipe.execute()
        return True
    except RedisError:
        _handle_redis_error()
        return False
    except Exception:
        return False


def flush_all_cache() -> dict:
    """Instantly invalidate ALL cached data by bumping the global epoch and pruning stale data keys."""
    client = _get_client()
    deleted = 0
    if client is not None:
        try:
            pipe = client.pipeline(transaction=False)
            pipe.incr(_ver_key("__global__"))
            pipe.incr(_stat_key("invalidations"))
            pipe.execute()
            # Best-effort non-blocking cleanup of data keys under our prefix
            batch: list[str] = []
            for k in client.scan_iter(match=f"{CACHE_PREFIX}:data:*", count=200):
                batch.append(k)
                if len(batch) >= 200:
                    deleted += int(client.delete(*batch))
                    batch.clear()
            if batch:
                deleted += int(client.delete(*batch))
        except RedisError:
            _handle_redis_error()
    return {"ok": True, "deleted_keys": deleted, "stats": get_cache_stats()}


def get_cache_stats() -> dict:
    if not CACHE_ENABLED:
        return {"enabled": False, "connected": False, "reason": "disabled_by_config"}
    client = _get_client()
    if client is None:
        return {"enabled": True, "connected": False, "reason": "unreachable"}
    try:
        info = client.info(section="memory")
        server_info = client.info(section="server")
        hits_raw, misses_raw, inv_raw = client.mget(
            _stat_key("hits"),
            _stat_key("misses"),
            _stat_key("invalidations"),
        )
        hits = int(hits_raw or 0)
        misses = int(misses_raw or 0)
        invalidations = int(inv_raw or 0)
        total_ops = hits + misses
        hit_rate = round((hits / total_ops) * 100.0, 1) if total_ops > 0 else 0.0

        # Count active data keys under our prefix (bounded scan)
        keys_count = 0
        for _ in client.scan_iter(match=f"{CACHE_PREFIX}:data:*", count=200):
            keys_count += 1
            if keys_count >= 5000:
                break

        return {
            "enabled": True,
            "connected": True,
            "redis_version": str(server_info.get("redis_version", "")),
            "memory_human": str(info.get("used_memory_human", "")),
            "hits": hits,
            "misses": misses,
            "hit_rate": hit_rate,
            "invalidations": invalidations,
            "keys_count": keys_count,
            "prefix": CACHE_PREFIX,
        }
    except RedisError:
        _handle_redis_error()
        return {"enabled": True, "connected": False, "reason": "error"}


# ---------------- DOMAIN-SPECIFIC INVALIDATION HELPERS ----------------
def invalidate_catalog() -> None:
    """Called when products, categories, collections, stories, or banners change."""
    bump_namespaces("catalog", "products", "dashboard")


def invalidate_reviews(product_id: str | None = None) -> None:
    """Surgical invalidation for a product's reviews + aggregated ratings & catalog."""
    targets = ["ratings", "catalog", "products", "dashboard"]
    if product_id:
        targets.append(f"reviews:{product_id}")
    bump_namespaces(*targets)


def invalidate_settings() -> None:
    """Called when StoreSettings change (prices, thresholds, hours, toggles)."""
    bump_namespaces("catalog", "products", "dashboard", "shipping")


def invalidate_order_created() -> None:
    """Called after COD or verified ZarinPal order: stock, revenue, and loyalty shipping all change."""
    bump_namespaces("catalog", "products", "dashboard", "shipping")


def invalidate_order_updated() -> None:
    """Called when admin changes order status/payment (affects dashboard stats & loyalty shipping if cancelled)."""
    bump_namespaces("dashboard", "shipping")


def invalidate_dashboard() -> None:
    """Called on coupons, users, tickets, chat messages, or newsletter changes."""
    bump_namespaces("dashboard")


def invalidate_traffic() -> None:
    """Called when a traffic hit is recorded."""
    bump_namespaces("traffic")
