import time
from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from .config import DATABASE_URL, DB_MAX_OVERFLOW, DB_POOL_RECYCLE, DB_POOL_SIZE

is_sqlite = DATABASE_URL.startswith("sqlite")
is_postgres = DATABASE_URL.startswith("postgresql")

if is_sqlite:
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.close()
else:
    engine = create_engine(
        DATABASE_URL,
        pool_size=DB_POOL_SIZE,
        max_overflow=DB_MAX_OVERFLOW,
        pool_recycle=DB_POOL_RECYCLE,
        pool_pre_ping=True,
        future=True,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def wait_for_db(max_retries: int = 20, delay_sec: float = 1.0) -> None:
    """Wait for PostgreSQL to accept connections on startup (e.g. Docker Compose boot)."""
    last_err: Exception | None = None
    for attempt in range(1, max_retries + 1):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except Exception as exc:
            last_err = exc
            if is_sqlite or attempt == max_retries:
                break
            time.sleep(delay_sec)
    if last_err:
        raise last_err


def _add_missing(table: str, additions: list[tuple[str, str]]) -> None:
    insp = inspect(engine)
    if not insp.has_table(table):
        return
    cols = {c["name"] for c in insp.get_columns(table)}
    with engine.begin() as conn:
        for col_name, col_def in additions:
            if col_name not in cols:
                if is_postgres:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col_name} {col_def}"))
                else:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))


def ensure_columns() -> None:
    """Safely add new columns to existing PostgreSQL/SQLite databases without dropping data."""
    b_true = "TRUE" if not is_sqlite else "1"
    b_false = "FALSE" if not is_sqlite else "0"

    _add_missing("categories", [
        ("img", "VARCHAR(500) NOT NULL DEFAULT ''"),
    ])
    _add_missing("users", [
        ("avatar", "VARCHAR(500) NOT NULL DEFAULT ''"),
    ])
    _add_missing("products", [
        ("compare_price", "INTEGER NOT NULL DEFAULT 0"),
        ("unit", "VARCHAR(64) NOT NULL DEFAULT '۱ عدد'"),
        ("brand", "VARCHAR(80) NOT NULL DEFAULT ''"),
        ("stock_qty", "INTEGER NOT NULL DEFAULT 50"),
        ("is_amazing", f"BOOLEAN NOT NULL DEFAULT {b_false}"),
        ("discount_percent", "INTEGER NOT NULL DEFAULT 0"),
    ])
    _add_missing("orders", [
        ("payment_method", "VARCHAR(24) NOT NULL DEFAULT 'online'"),
        ("payment_status", "VARCHAR(24) NOT NULL DEFAULT 'unpaid'"),
        ("payment_gateway", "VARCHAR(32) NOT NULL DEFAULT 'zarinpal_sandbox'"),
        ("payment_authority", "VARCHAR(120) NOT NULL DEFAULT ''"),
        ("payment_ref_id", "VARCHAR(64) NOT NULL DEFAULT ''"),
        ("payment_card_pan", "VARCHAR(40) NOT NULL DEFAULT ''"),
        ("paid_at", "BIGINT"),
        ("coupon_code", "VARCHAR(40) NOT NULL DEFAULT ''"),
        ("discount", "INTEGER NOT NULL DEFAULT 0"),
        ("delivery_slot", "VARCHAR(80) NOT NULL DEFAULT ''"),
        ("idempotency_key", "VARCHAR(128)"),
    ])
    _add_missing("store_settings", [
        ("brand_name", "VARCHAR(80) NOT NULL DEFAULT 'سوپرمارکت ولیعصر'"),
        ("brand_sub", "VARCHAR(80) NOT NULL DEFAULT 'VALIASR SUPERMARKET'"),
        ("brand_full", "VARCHAR(120) NOT NULL DEFAULT 'سوپرمارکت ولیعصر'"),
        ("brand_tagline", "JSON"),
        ("order_prefix", "VARCHAR(12) NOT NULL DEFAULT 'VL-'"),
        ("currency_label", "JSON"),
        ("logo_url", "VARCHAR(500) NOT NULL DEFAULT '/assets/brand/valiasr-logo.png'"),
        ("accent_primary", "VARCHAR(16) NOT NULL DEFAULT '#EA4C2B'"),
        ("accent_secondary", "VARCHAR(16) NOT NULL DEFAULT '#F39C12'"),
        ("announcement_enabled", f"BOOLEAN NOT NULL DEFAULT {b_true}"),
        ("announcement_text", "JSON"),
        ("free_shipping_threshold", "INTEGER NOT NULL DEFAULT 300000"),
        ("auto_approve_reviews", f"BOOLEAN NOT NULL DEFAULT {b_true}"),
        ("enable_stories", f"BOOLEAN NOT NULL DEFAULT {b_true}"),
        ("enable_reviews", f"BOOLEAN NOT NULL DEFAULT {b_true}"),
        ("enable_coupons", f"BOOLEAN NOT NULL DEFAULT {b_true}"),
        ("enable_cod", f"BOOLEAN NOT NULL DEFAULT {b_true}"),
        ("enable_delivery_slot", f"BOOLEAN NOT NULL DEFAULT {b_false}"),
        ("free_shipping_every_n_orders", "INTEGER NOT NULL DEFAULT 4"),
        ("schedule_enabled", f"BOOLEAN NOT NULL DEFAULT {b_false}"),
        ("open_time", "VARCHAR(8) NOT NULL DEFAULT '08:00'"),
        ("close_time", "VARCHAR(8) NOT NULL DEFAULT '23:30'"),
    ])


def check_db_health() -> dict:
    try:
        with engine.connect() as conn:
            ver = ""
            if is_postgres:
                row = conn.execute(text("SHOW server_version")).first()
                ver = str(row[0]) if row else ""
            else:
                row = conn.execute(text("SELECT sqlite_version()")).first()
                ver = str(row[0]) if row else ""
        return {
            "ok": True,
            "engine": "postgresql" if is_postgres else "sqlite",
            "version": ver,
            "pool_size": DB_POOL_SIZE if is_postgres else 1,
        }
    except Exception as exc:
        return {
            "ok": False,
            "engine": "postgresql" if is_postgres else "sqlite",
            "error": str(exc),
        }


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
