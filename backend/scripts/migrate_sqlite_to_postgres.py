"""
One-command migration script: copy existing data from SQLite (`valiasr.db`) into PostgreSQL.

Usage:
  python scripts/migrate_sqlite_to_postgres.py \
    --sqlite ./valiasr.db \
    --postgres postgresql+psycopg://valiasr:valiasr1234@127.0.0.1:5432/valiasr
"""

import argparse
import os
import sys
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker

# Ensure `app` package is importable when invoked from backend/
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.database import Base  # noqa: E402
from app.models.entities import (  # noqa: E402
    Banner,
    Category,
    ChatMessage,
    ChatSession,
    Collection,
    Coupon,
    IdempotencyKey,
    NewsletterSubscriber,
    Order,
    PasswordReset,
    PhoneOtp,
    PaymentSession,
    Product,
    Review,
    StoreSettings,
    Story,
    SupportTicket,
    TicketMessage,
    TrafficHit,
    User,
)

# Ordered by ForeignKey dependencies
MODELS = [
    StoreSettings,
    User,
    PasswordReset,
    PhoneOtp,
    Category,
    Collection,
    Product,
    Banner,
    Story,
    Coupon,
    Order,
    Review,
    PaymentSession,
    IdempotencyKey,
    SupportTicket,
    TicketMessage,
    ChatSession,
    ChatMessage,
    TrafficHit,
    NewsletterSubscriber,
]


def normalize_pg(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


def migrate(sqlite_path: str, pg_url: str) -> None:
    if not os.path.exists(sqlite_path):
        print(f"SQLite file not found: {sqlite_path}")
        sys.exit(1)

    src_engine = create_engine(f"sqlite:///{Path(sqlite_path).resolve().as_posix()}", future=True)
    dst_engine = create_engine(normalize_pg(pg_url), future=True)

    Base.metadata.create_all(bind=dst_engine)

    SrcSession = sessionmaker(bind=src_engine, future=True)
    DstSession = sessionmaker(bind=dst_engine, future=True)

    src_insp = inspect(src_engine)
    src_db = SrcSession()
    dst_db = DstSession()

    try:
        for model in MODELS:
            tbl = model.__tablename__
            if not src_insp.has_table(tbl):
                continue

            src_cols = {c["name"] for c in src_insp.get_columns(tbl)}
            model_cols = [c.name for c in model.__table__.columns if c.name in src_cols]
            pk_cols = [c.name for c in model.__table__.primary_key.columns]

            rows = src_db.execute(text(f"SELECT {', '.join(model_cols)} FROM {tbl}")).mappings().all()
            inserted = 0
            for row in rows:
                data = dict(row)
                # Normalize empty unique strings to None for PostgreSQL
                if tbl == "users" and data.get("email") == "":
                    data["email"] = None
                if tbl == "orders" and data.get("idempotency_key") == "":
                    data["idempotency_key"] = None

                # Check if PK already exists in destination
                if len(pk_cols) == 1:
                    exists = dst_db.get(model, data[pk_cols[0]])
                    if exists is not None:
                        continue

                dst_db.merge(model(**data))
                inserted += 1

            dst_db.commit()
            print(f"  [{tbl}] migrated {inserted} / {len(rows)} rows")

        # Reset PostgreSQL sequences for integer primary keys
        with dst_engine.begin() as conn:
            for model in MODELS:
                tbl = model.__tablename__
                pks = list(model.__table__.primary_key.columns)
                if len(pks) == 1 and str(pks[0].type).upper().startswith("INT"):
                    pk = pks[0].name
                    conn.execute(
                        text(
                            f"SELECT setval(pg_get_serial_sequence('{tbl}', '{pk}'), "
                            f"COALESCE((SELECT MAX({pk}) FROM {tbl}), 1), true)"
                        )
                    )
        print("Migration complete! All PostgreSQL sequences synchronized.")
    finally:
        src_db.close()
        dst_db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Migrate Valiasr SQLite DB to PostgreSQL")
    parser.add_argument("--sqlite", default="./valiasr.db", help="Path to SQLite file")
    parser.add_argument(
        "--postgres",
        default=os.getenv("DATABASE_URL", "postgresql+psycopg://valiasr:valiasr1234@127.0.0.1:5432/valiasr"),
        help="Destination PostgreSQL SQLAlchemy URL",
    )
    args = parser.parse_args()
    migrate(args.sqlite, args.postgres)
