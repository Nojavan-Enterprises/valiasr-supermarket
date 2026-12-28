from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .core.cache import close_cache, init_cache
from .core.config import CORS_ORIGINS, UPLOAD_DIR
from .core.database import Base, SessionLocal, engine, ensure_columns, wait_for_db
from .routers import admin, auth, catalog, chat, coupons, orders, payments, reviews, tickets
from .services.seed import seed_all


@asynccontextmanager
async def lifespan(_: FastAPI):
    wait_for_db()
    Base.metadata.create_all(bind=engine)
    ensure_columns()
    db = SessionLocal()
    try:
        seed_all(db)
    finally:
        db.close()
    init_cache()
    try:
        yield
    finally:
        close_cache()


app = FastAPI(
    title="Valiasr Supermarket API (PostgreSQL + Redis Cache)",
    version="3.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Idempotency-Replayed", "X-Cache"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

app.include_router(catalog.router)
app.include_router(reviews.router)
app.include_router(coupons.router)
app.include_router(auth.router)
app.include_router(orders.router)
app.include_router(payments.router)
app.include_router(tickets.router)
app.include_router(chat.router)
app.include_router(admin.router)
