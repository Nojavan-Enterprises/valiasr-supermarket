import math
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from ..core.cache import (
    cache_get,
    cache_set,
    get_cache_stats,
    hash_params,
    invalidate_dashboard,
    invalidate_traffic,
)
from ..core.config import CACHE_TTL_CATALOG, CACHE_TTL_PRODUCTS
from ..core.database import check_db_health, get_db
from ..models.entities import (
    Banner,
    Category,
    Collection,
    NewsletterSubscriber,
    Product,
    StoreSettings,
    Story,
    TrafficHit,
)
from ..schemas.dto import HitCreate, NewsletterIn
from ..services.serializers import (
    serialize_banner,
    serialize_category,
    serialize_collection,
    serialize_product,
    serialize_settings,
    serialize_story,
)
from ..services.sms import get_sms_status
from ..services.store_hours import overlay_live_store_hours
from .reviews import get_rating_map

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/health")
def health():
    db_info = check_db_health()
    redis_info = get_cache_stats()
    return {
        "ok": bool(db_info.get("ok")),
        "database": db_info,
        "redis": redis_info,
        "sms": get_sms_status(),
    }


@router.get("/catalog")
def get_catalog(response: Response, db: Session = Depends(get_db)):
    cached, hit = cache_get("catalog", "full")
    if hit and isinstance(cached, dict):
        # Overlay real-time Tehran open/close hours so cached catalog is never stale on store schedule
        if isinstance(cached.get("settings"), dict):
            cached["settings"] = overlay_live_store_hours(cached["settings"])
        response.headers["X-Cache"] = "HIT"
        return cached

    settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
    collections = db.query(Collection).order_by(Collection.sort_order.asc()).all()
    categories = db.query(Category).order_by(Category.sort_order.asc()).all()
    products = (
        db.query(Product)
        .filter(Product.visible == True)  # noqa: E712
        .order_by(Product.sort_order.asc(), Product.created_at.desc())
        .all()
    )
    stories = (
        db.query(Story)
        .filter(Story.visible == True)  # noqa: E712
        .order_by(Story.sort_order.asc(), Story.created_at.desc())
        .all()
    )
    banners = (
        db.query(Banner)
        .filter(Banner.visible == True)  # noqa: E712
        .order_by(Banner.slot.asc(), Banner.sort_order.asc(), Banner.id.asc())
        .all()
    )
    rmap = get_rating_map(db)
    payload = {
        "settings": serialize_settings(settings) if settings else {},
        "collections": [serialize_collection(c) for c in collections],
        "categories": [serialize_category(c) for c in categories],
        "products": [serialize_product(p, rmap) for p in products],
        "stories": [serialize_story(s) for s in stories],
        "banners": [serialize_banner(b) for b in banners],
    }
    cache_set("catalog", payload, ttl=CACHE_TTL_CATALOG, identifier="full")
    response.headers["X-Cache"] = "MISS"
    return payload


@router.get("/products")
def list_paginated_products(
    response: Response,
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=60),
    cat: str = Query("all"),
    col: str = Query(""),
    size: str = Query(""),
    q: str = Query(""),
    sort: str = Query("new"),
    min_price: int | None = Query(None, ge=0),
    max_price: int | None = Query(None, ge=0),
    in_stock: bool = Query(False),
    amazing: bool = Query(False),
    db: Session = Depends(get_db),
):
    q_ident = hash_params({
        "page": page,
        "limit": limit,
        "cat": cat,
        "col": col,
        "size": size,
        "q": q.strip().lower(),
        "sort": sort,
        "min_price": min_price,
        "max_price": max_price,
        "in_stock": in_stock,
        "amazing": amazing,
    })
    cached, hit = cache_get("products", q_ident)
    if hit and isinstance(cached, dict):
        response.headers["X-Cache"] = "HIT"
        return cached

    rows = (
        db.query(Product)
        .filter(Product.visible == True)  # noqa: E712
        .order_by(Product.sort_order.asc(), Product.created_at.desc())
        .all()
    )
    rmap = get_rating_map(db)
    term = q.strip().lower()

    filtered = []
    for p in rows:
        if cat and cat != "all" and p.cat != cat:
            continue
        if col and p.col != col:
            continue
        if size and size not in (p.sizes or []):
            continue
        if min_price is not None and p.price < min_price:
            continue
        if max_price is not None and p.price > max_price:
            continue
        if amazing and not p.is_amazing:
            continue
        if in_stock and (p.stock_qty is not None and p.stock_qty <= 0):
            continue
        if term:
            name_obj = p.name or {}
            note_obj = p.note or {}
            hay = f"{p.id} {p.brand or ''} {p.unit or ''} {name_obj.get('fa','')} {name_obj.get('en','')} {name_obj.get('tr','')} {note_obj.get('fa','')}".lower()
            if term not in hay:
                continue
        filtered.append(p)

    if sort == "low":
        filtered.sort(key=lambda x: x.price)
    elif sort == "high":
        filtered.sort(key=lambda x: -x.price)
    elif sort == "rating":
        filtered.sort(key=lambda x: -(rmap.get(x.id, (0.0, 0))[0]))
    else:
        filtered.sort(key=lambda x: (0 if x.badge else 1, x.sort_order))

    total = len(filtered)
    pages = max(1, math.ceil(total / limit))
    start = (page - 1) * limit
    slice_rows = filtered[start : start + limit]

    result = {
        "items": [serialize_product(p, rmap) for p in slice_rows],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
    }
    cache_set("products", result, ttl=CACHE_TTL_PRODUCTS, identifier=q_ident)
    response.headers["X-Cache"] = "MISS"
    return result


@router.post("/hits")
def record_hit(payload: HitCreate, db: Session = Depends(get_db)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    row = (
        db.query(TrafficHit)
        .filter(
            TrafficHit.day == today,
            TrafficHit.route_key == payload.k,
            TrafficHit.device == payload.d,
        )
        .first()
    )
    if row:
        row.hits += 1
    else:
        db.add(TrafficHit(day=today, route_key=payload.k, device=payload.d, hits=1))
    db.commit()
    invalidate_traffic()
    return {"ok": True}


@router.post("/newsletter")
def subscribe_newsletter(payload: NewsletterIn, db: Session = Depends(get_db)):
    contact = payload.contact.strip().lower()
    existing = db.query(NewsletterSubscriber).filter(NewsletterSubscriber.contact == contact).first()
    if not existing:
        db.add(NewsletterSubscriber(contact=contact))
        db.commit()
        invalidate_dashboard()
    return {"ok": True}
