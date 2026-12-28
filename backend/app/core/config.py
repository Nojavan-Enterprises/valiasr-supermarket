import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent.parent


def _normalize_db_url(url: str) -> str:
    u = (url or "").strip()
    if not u:
        return "postgresql+psycopg://valiasr:valiasr1234@127.0.0.1:5432/valiasr"
    if u.startswith("postgres://"):
        return "postgresql+psycopg://" + u[len("postgres://") :]
    if u.startswith("postgresql://"):
        return "postgresql+psycopg://" + u[len("postgresql://") :]
    return u


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


DATABASE_URL = _normalize_db_url(
    os.getenv("DATABASE_URL", "postgresql+psycopg://valiasr:valiasr1234@127.0.0.1:5432/valiasr")
)
DB_POOL_SIZE = int(os.getenv("DB_POOL_SIZE", "10"))
DB_MAX_OVERFLOW = int(os.getenv("DB_MAX_OVERFLOW", "20"))
DB_POOL_RECYCLE = int(os.getenv("DB_POOL_RECYCLE", "1800"))

REDIS_URL = os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0").strip()
CACHE_ENABLED = _env_bool("CACHE_ENABLED", True)
CACHE_PREFIX = os.getenv("CACHE_PREFIX", "valiasr:v1").strip().rstrip(":")
CACHE_TTL_CATALOG = int(os.getenv("CACHE_TTL_CATALOG", "300"))
CACHE_TTL_PRODUCTS = int(os.getenv("CACHE_TTL_PRODUCTS", "180"))
CACHE_TTL_REVIEWS = int(os.getenv("CACHE_TTL_REVIEWS", "180"))
CACHE_TTL_DASHBOARD = int(os.getenv("CACHE_TTL_DASHBOARD", "60"))
CACHE_TTL_TRAFFIC = int(os.getenv("CACHE_TTL_TRAFFIC", "60"))
CACHE_TTL_SHIPPING = int(os.getenv("CACHE_TTL_SHIPPING", "60"))

JWT_SECRET = os.getenv("JWT_SECRET", "valiasr-dev-secret-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_ACCESS_MINUTES = int(os.getenv("JWT_ACCESS_MINUTES", "120"))
JWT_REFRESH_DAYS = int(os.getenv("JWT_REFRESH_DAYS", "14"))

ADMIN_PHONE = os.getenv("ADMIN_PHONE", "09120000000")
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@valiasrmarket.ir")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "valiasr1234")

# MeliPayamak Console SMS Configuration
SMS_ENABLED = _env_bool("SMS_ENABLED", True)
MELIPAYAMAK_API_BASE = os.getenv("MELIPAYAMAK_API_BASE", "https://console.melipayamak.com/api/send").strip().rstrip("/")
MELIPAYAMAK_TOKEN = os.getenv("MELIPAYAMAK_TOKEN", "").strip()
MELIPAYAMAK_FROM = os.getenv("MELIPAYAMAK_FROM", "").strip()
MELIPAYAMAK_OTP_URL = os.getenv("MELIPAYAMAK_OTP_URL", "").strip()
MELIPAYAMAK_SIMPLE_URL = os.getenv("MELIPAYAMAK_SIMPLE_URL", "").strip()
MELIPAYAMAK_OTP_SEND_WITH = _env_bool("MELIPAYAMAK_OTP_SEND_WITH", True)
SMS_OTP_LENGTH = max(4, min(8, int(os.getenv("SMS_OTP_LENGTH", "5"))))
SMS_OTP_EXPIRE_MINUTES = max(1, min(30, int(os.getenv("SMS_OTP_EXPIRE_MINUTES", "5"))))
SMS_OTP_RESEND_SECONDS = max(15, min(300, int(os.getenv("SMS_OTP_RESEND_SECONDS", "45"))))
SMS_REQUIRE_REGISTER_OTP = _env_bool("SMS_REQUIRE_REGISTER_OTP", False)
SMS_NOTIFY_ORDER_CREATED = _env_bool("SMS_NOTIFY_ORDER_CREATED", True)
SMS_NOTIFY_ORDER_STATUS = _env_bool("SMS_NOTIFY_ORDER_STATUS", True)
SMS_TIMEOUT_SECONDS = float(os.getenv("SMS_TIMEOUT_SECONDS", "10"))

ZARINPAL_MERCHANT_ID = os.getenv("ZARINPAL_MERCHANT_ID", "00000000-0000-0000-0000-000000000000")
ZARINPAL_SANDBOX = _env_bool("ZARINPAL_SANDBOX", True)
ZARINPAL_FALLBACK_MOCK = _env_bool("ZARINPAL_FALLBACK_MOCK", True)
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")

DEV_SHOW_RESET_CODE = _env_bool("DEV_SHOW_RESET_CODE", False)

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads"))).resolve()
for _sub in ("p", "stories", "avatars", "brand", "categories", "banners"):
    (UPLOAD_DIR / _sub).mkdir(parents=True, exist_ok=True)

CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if o.strip()
]
