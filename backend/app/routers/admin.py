import csv
import io
import math
import re
import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.cache import (
    cache_get,
    cache_set,
    flush_all_cache,
    get_cache_stats,
    invalidate_catalog,
    invalidate_dashboard,
    invalidate_order_updated,
    invalidate_reviews,
    invalidate_settings,
)
from ..core.config import CACHE_TTL_DASHBOARD, CACHE_TTL_TRAFFIC
from ..core.database import check_db_health, get_db
from ..core.security import get_current_admin
from ..models.entities import (
    Banner,
    Category,
    Collection,
    Coupon,
    NewsletterSubscriber,
    Order,
    Product,
    Review,
    StoreSettings,
    Story,
    ChatSession,
    SupportTicket,
    TrafficHit,
    User,
)
from ..schemas.dto import (
    AdminReviewPatch,
    AdminUserPatch,
    BannerUpsert,
    CategoryUpsert,
    CollectionUpsert,
    CouponUpsert,
    OrderStatusPatch,
    ProductUpsert,
    SettingsPatch,
    StoryUpsert,
)
from ..services.seed import seed_all
from ..services.sms import get_sms_status, notify_order_stage
from ..services.store_hours import compute_store_availability
from ..services.serializers import (
    serialize_banner,
    serialize_category,
    serialize_collection,
    serialize_coupon,
    serialize_order,
    serialize_product,
    serialize_review,
    serialize_settings,
    serialize_story,
    serialize_user,
)
from ..services.uploads import save_banner_photo, save_brand_logo, save_category_photo, save_product_photo, save_story_photo
from .reviews import get_rating_map

router = APIRouter(prefix="/api/admin", tags=["admin"])


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or f"id-{secrets.token_hex(3)}"


@router.get("/dashboard")
def dashboard(
    response: Response,
    days: int = Query(14, ge=7, le=90),
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    ident = f"days:{days}"
    cached, hit = cache_get("dashboard", ident)
    if hit and isinstance(cached, dict):
        response.headers["X-Cache"] = "HIT"
        return cached

    orders = db.query(Order).order_by(Order.placed_at.desc()).all()
    valid_orders = [o for o in orders if o.status != "cancelled"]
    active_orders = [o for o in orders if o.status in ("new", "confirmed", "shipped")]

    revenue = sum(int(o.total or 0) for o in valid_orders)
    avg_order_value = int(round(revenue / len(valid_orders))) if valid_orders else 0

    today_dt = datetime.now(timezone.utc).date()
    today_str = today_dt.strftime("%Y-%m-%d")
    period_dates = [(today_dt - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days - 1, -1, -1)]
    prev_dates = set(
        (today_dt - timedelta(days=i)).strftime("%Y-%m-%d")
        for i in range(days * 2 - 1, days - 1, -1)
    )
    period_set = set(period_dates)

    daily_map = {
        d: {"day": d, "label": d[5:], "revenue": 0, "orders": 0, "online": 0, "cod": 0}
        for d in period_dates
    }

    revenue_today = 0
    orders_today = 0
    revenue_period = 0
    revenue_prev_period = 0
    online_count = 0
    online_revenue = 0
    cod_count = 0
    cod_revenue = 0

    status_breakdown = {"new": 0, "confirmed": 0, "shipped": 0, "delivered": 0, "cancelled": 0}
    prod_sales: dict[str, dict] = {}
    cat_sales: dict[str, dict] = {}

    all_products = db.query(Product).all()
    prod_lookup = {p.id: p for p in all_products}
    cat_lookup = {c.id: (c.name or {}) for c in db.query(Category).all()}

    for o in orders:
        st = o.status if o.status in status_breakdown else "new"
        status_breakdown[st] += 1

        if o.status == "cancelled":
            continue

        dt_str = datetime.fromtimestamp((o.placed_at or 0) / 1000.0, tz=timezone.utc).strftime("%Y-%m-%d")
        amt = int(o.total or 0)
        is_cod = (o.payment_method or "online") == "cod"

        if is_cod:
            cod_count += 1
            cod_revenue += amt
        else:
            online_count += 1
            online_revenue += amt

        if dt_str == today_str:
            revenue_today += amt
            orders_today += 1
        if dt_str in period_set:
            revenue_period += amt
            bucket = daily_map[dt_str]
            bucket["revenue"] += amt
            bucket["orders"] += 1
            if is_cod:
                bucket["cod"] += amt
            else:
                bucket["online"] += amt
        elif dt_str in prev_dates:
            revenue_prev_period += amt

        for it in (o.items or []):
            pid = str(it.get("id") or "")
            qty = int(it.get("qty") or 1)
            line_rev = int(it.get("price") or 0) * qty
            if pid:
                p_obj = prod_lookup.get(pid)
                if pid not in prod_sales:
                    prod_sales[pid] = {
                        "id": pid,
                        "name": it.get("name") or (p_obj.name if p_obj else {"fa": pid, "en": pid, "tr": pid}),
                        "img": it.get("img") or ((p_obj.images or [""])[0] if p_obj else ""),
                        "unit": it.get("unit") or (p_obj.unit if p_obj else ""),
                        "stock_qty": int(p_obj.stock_qty) if p_obj and p_obj.stock_qty is not None else 0,
                        "units_sold": 0,
                        "revenue": 0,
                    }
                prod_sales[pid]["units_sold"] += qty
                prod_sales[pid]["revenue"] += line_rev

                cid = p_obj.cat if p_obj else "other"
                if cid not in cat_sales:
                    cat_sales[cid] = {
                        "id": cid,
                        "name": cat_lookup.get(cid, {"fa": cid, "en": cid, "tr": cid}),
                        "units": 0,
                        "revenue": 0,
                    }
                cat_sales[cid]["units"] += qty
                cat_sales[cid]["revenue"] += line_rev

    if revenue_prev_period > 0:
        revenue_growth = round(((revenue_period - revenue_prev_period) / revenue_prev_period) * 100.0, 1)
    elif revenue_period > 0:
        revenue_growth = 100.0
    else:
        revenue_growth = 0.0

    top_products = sorted(prod_sales.values(), key=lambda x: (-x["revenue"], -x["units_sold"]))[:6]
    cat_total_rev = max(1, sum(c["revenue"] for c in cat_sales.values()))
    category_sales = sorted(
        [
            {**c, "share": round((c["revenue"] / cat_total_rev) * 100)}
            for c in cat_sales.values()
        ],
        key=lambda x: -x["revenue"],
    )[:6]

    low_stock_rows = (
        db.query(Product)
        .filter(Product.stock_qty <= 15)
        .order_by(Product.stock_qty.asc(), Product.sort_order.asc())
        .limit(6)
        .all()
    )
    low_stock_items = [
        {
            "id": p.id,
            "name": p.name or {},
            "unit": p.unit or "",
            "img": (p.images or [""])[0],
            "stock_qty": int(p.stock_qty or 0),
            "price": int(p.price or 0),
        }
        for p in low_stock_rows
    ]

    total_users = db.query(User).filter(User.role == "customer").count()
    total_products = len(all_products)
    visible_products = sum(1 for p in all_products if p.visible)
    low_stock_count = sum(1 for p in all_products if (p.stock_qty or 0) <= 10)
    total_hits = db.query(func.coalesce(func.sum(TrafficHit.hits), 0)).scalar() or 0
    settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()

    out = {
        "days": days,
        "revenue": revenue,
        "revenue_today": revenue_today,
        "revenue_period": revenue_period,
        "revenue_prev_period": revenue_prev_period,
        "revenue_growth": revenue_growth,
        "avg_order_value": avg_order_value,
        "orders_total": len(orders),
        "orders_today": orders_today,
        "orders_active": len(active_orders),
        "users_total": total_users,
        "products_total": total_products,
        "products_visible": visible_products,
        "low_stock_count": low_stock_count,
        "low_stock_items": low_stock_items,
        "banners_total": db.query(Banner).count(),
        "stories_total": db.query(Story).count(),
        "stories_visible": db.query(Story).filter(Story.visible == True).count(),  # noqa: E712
        "reviews_total": db.query(Review).count(),
        "reviews_pending": db.query(Review).filter(Review.approved == False).count(),  # noqa: E712
        "coupons_active": db.query(Coupon).filter(Coupon.active == True).count(),  # noqa: E712
        "subscribers_total": db.query(NewsletterSubscriber).count(),
        "tickets_open": db.query(SupportTicket).filter(SupportTicket.status.in_(("open", "pending"))).count(),
        "chat_unread": int(db.query(func.coalesce(func.sum(ChatSession.unread_admin), 0)).scalar() or 0),
        "traffic_hits": int(total_hits),
        "store_open": compute_store_availability(settings)["is_open_now"] if settings else True,
        "revenue_series": [daily_map[d] for d in period_dates],
        "payment_breakdown": {
            "online_count": online_count,
            "online_revenue": online_revenue,
            "cod_count": cod_count,
            "cod_revenue": cod_revenue,
        },
        "status_breakdown": status_breakdown,
        "top_products": top_products,
        "category_sales": category_sales,
        "recent_orders": [serialize_order(o) for o in orders[:8]],
    }
    cache_set("dashboard", out, ttl=CACHE_TTL_DASHBOARD, identifier=ident)
    response.headers["X-Cache"] = "MISS"
    return out


@router.post("/upload")
async def upload_photo(file: UploadFile = File(...), _: User = Depends(get_current_admin)):
    return await save_product_photo(file)


@router.post("/upload-story")
async def upload_story_photo(file: UploadFile = File(...), _: User = Depends(get_current_admin)):
    return await save_story_photo(file)


@router.post("/upload-brand")
async def upload_brand_logo(file: UploadFile = File(...), _: User = Depends(get_current_admin)):
    return await save_brand_logo(file)


@router.post("/upload-category")
async def upload_category_photo(file: UploadFile = File(...), _: User = Depends(get_current_admin)):
    return await save_category_photo(file)


# ---------------- PRODUCTS (PAGINATED) ----------------
@router.get("/products")
def list_products(
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=100),
    cat: str = Query("all"),
    q: str = Query(""),
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(Product).order_by(Product.sort_order.asc(), Product.created_at.desc()).all()
    rmap = get_rating_map(db)
    term = q.strip().lower()
    filtered = []
    for p in rows:
        if cat and cat != "all" and p.cat != cat:
            continue
        if term:
            nm = p.name or {}
            hay = f"{p.id} {nm.get('fa','')} {nm.get('en','')} {nm.get('tr','')} {p.cat}".lower()
            if term not in hay:
                continue
        filtered.append(p)
    total = len(filtered)
    pages = max(1, math.ceil(total / limit))
    start = (page - 1) * limit
    return {
        "items": [serialize_product(p, rmap) for p in filtered[start : start + limit]],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
    }


@router.post("/products")
def upsert_product(
    payload: ProductUpsert,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    pid = (payload.id or slugify(payload.name.en or payload.name.fa)).strip()
    row = db.query(Product).filter(Product.id == pid).first()
    imgs = payload.images or ["/assets/img/sm-milk-kalleh"]
    colours = [c.model_dump() for c in payload.colours] or [
        {"hex": "#111111", "fa": "مشکی", "en": "Black", "tr": "Siyah"}
    ]
    sale_price = int(payload.price)
    base_price = int(payload.comparePrice or 0)
    disc_pct = int(payload.discountPercent or 0)
    if base_price > sale_price > 0:
        disc_pct = round(((base_price - sale_price) / base_price) * 100)
    elif disc_pct > 0 and sale_price > 0 and base_price <= sale_price:
        base_price = sale_price
        sale_price = max(0, int(round(base_price * (100 - disc_pct) / 100)))
    else:
        base_price = 0
        disc_pct = 0

    if row:
        row.name = payload.name.model_dump()
        row.cat = payload.cat
        row.col = payload.col
        row.brand = payload.brand.strip()
        row.unit = payload.unit.strip() or "۱ عدد"
        row.price = sale_price
        row.compare_price = base_price
        row.discount_percent = disc_pct
        row.stock_qty = payload.stockQty
        row.is_amazing = payload.isAmazing
        row.images = imgs
        row.sizes = payload.sizes or ["OS"]
        row.soldout = payload.soldout
        row.fit = payload.fit
        row.badge = payload.badge
        row.colours = colours
        row.note = payload.note.model_dump()
        row.detail = payload.detail.model_dump()
        row.fabric = payload.fabric.model_dump()
        row.care = payload.care.model_dump()
        row.visible = payload.visible
        row.sort_order = payload.sortOrder
    else:
        row = Product(
            id=pid,
            name=payload.name.model_dump(),
            cat=payload.cat,
            col=payload.col,
            brand=payload.brand.strip(),
            unit=payload.unit.strip() or "۱ عدد",
            price=sale_price,
            compare_price=base_price,
            discount_percent=disc_pct,
            stock_qty=payload.stockQty,
            is_amazing=payload.isAmazing,
            images=imgs,
            sizes=payload.sizes or ["OS"],
            soldout=payload.soldout,
            fit=payload.fit,
            badge=payload.badge,
            colours=colours,
            note=payload.note.model_dump(),
            detail=payload.detail.model_dump(),
            fabric=payload.fabric.model_dump(),
            care=payload.care.model_dump(),
            visible=payload.visible,
            sort_order=payload.sortOrder,
        )
        db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_product(row)


@router.patch("/products/{pid}/visible")
def toggle_product_visible(pid: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    row = db.query(Product).filter(Product.id == pid).first()
    if not row:
        raise HTTPException(status_code=404, detail="Product not found")
    row.visible = not bool(row.visible)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_product(row)


@router.delete("/products/{pid}")
def delete_product(pid: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    db.query(Product).filter(Product.id == pid).delete()
    db.commit()
    invalidate_catalog()
    return {"ok": True}


@router.post("/products/reset")
def reset_products(_: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    seed_all(db, force_products=True)
    invalidate_catalog()
    return {"ok": True}


# ---------------- CATEGORIES & COLLECTIONS (WHITE-LABEL) ----------------
@router.post("/categories")
def upsert_category(payload: CategoryUpsert, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    cid = (payload.id or slugify(payload.name.en or payload.name.fa)).strip()
    row = db.query(Category).filter(Category.id == cid).first()
    if row:
        row.name = payload.name.model_dump()
        row.img = payload.img.strip()
        row.sort_order = payload.sortOrder
    else:
        row = Category(
            id=cid,
            name=payload.name.model_dump(),
            img=payload.img.strip(),
            sort_order=payload.sortOrder or db.query(Category).count(),
        )
        db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_category(row)


@router.delete("/categories/{cid}")
def delete_category(cid: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    db.query(Category).filter(Category.id == cid).delete()
    db.commit()
    invalidate_catalog()
    return {"ok": True}


@router.post("/collections")
def upsert_collection(payload: CollectionUpsert, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    cid = (payload.id or slugify(payload.name)).strip()
    row = db.query(Collection).filter(Collection.id == cid).first()
    if row:
        row.name = payload.name
        row.season = payload.season.model_dump()
        row.accent = payload.accent
        row.accent2 = payload.accent2
        row.img = payload.img
        row.lede = payload.lede.model_dump()
        row.body = payload.body.model_dump()
        row.sort_order = payload.sortOrder
    else:
        row = Collection(
            id=cid,
            name=payload.name,
            season=payload.season.model_dump(),
            accent=payload.accent,
            accent2=payload.accent2,
            img=payload.img,
            lede=payload.lede.model_dump(),
            body=payload.body.model_dump(),
            sort_order=payload.sortOrder or db.query(Collection).count(),
        )
        db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_collection(row)


@router.delete("/collections/{cid}")
def delete_collection(cid: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    db.query(Collection).filter(Collection.id == cid).delete()
    db.commit()
    invalidate_catalog()
    return {"ok": True}


# ---------------- STORIES ----------------
@router.get("/stories")
def list_stories(_: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = db.query(Story).order_by(Story.sort_order.asc(), Story.created_at.desc()).all()
    return [serialize_story(s) for s in rows]


@router.post("/stories")
def upsert_story(payload: StoryUpsert, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    sid = (payload.id or slugify(payload.title.en or payload.title.fa or "story")).strip()
    row = db.query(Story).filter(Story.id == sid).first()
    if row:
        row.col = payload.col
        row.img = payload.img
        row.title = payload.title.model_dump()
        row.caption = payload.caption.model_dump()
        row.items = list(payload.items or [])
        row.visible = payload.visible
        row.sort_order = payload.sortOrder
    else:
        row = Story(
            id=sid,
            col=payload.col,
            img=payload.img,
            title=payload.title.model_dump(),
            caption=payload.caption.model_dump(),
            items=list(payload.items or []),
            visible=payload.visible,
            sort_order=payload.sortOrder if payload.sortOrder else db.query(Story).count(),
        )
        db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_story(row)


@router.patch("/stories/{sid}/visible")
def toggle_story_visible(sid: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    row = db.query(Story).filter(Story.id == sid).first()
    if not row:
        raise HTTPException(status_code=404, detail="Story not found")
    row.visible = not bool(row.visible)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_story(row)


@router.delete("/stories/{sid}")
def delete_story(sid: str, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    db.query(Story).filter(Story.id == sid).delete()
    db.commit()
    invalidate_catalog()
    return {"ok": True}


@router.post("/stories/reset")
def reset_stories(_: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    seed_all(db, force_stories=True)
    invalidate_catalog()
    return {"ok": True}


# ---------------- REVIEWS MODERATION (PAGINATED) ----------------
@router.get("/reviews")
def admin_list_reviews(
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=50),
    status: str = Query("all"),
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Review)
    pending_count = db.query(Review).filter(Review.approved == False).count()  # noqa: E712
    if status == "pending":
        q = q.filter(Review.approved == False)  # noqa: E712
    elif status == "approved":
        q = q.filter(Review.approved == True)  # noqa: E712

    total = q.count()
    pages = max(1, math.ceil(total / limit))
    rows = q.order_by(Review.created_at.desc()).offset((page - 1) * limit).limit(limit).all()

    pnames = {p.id: p.name for p in db.query(Product.id, Product.name).all()}
    return {
        "items": [serialize_review(r, pnames.get(r.product_id)) for r in rows],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "pending_count": pending_count,
    }


@router.patch("/reviews/{rid}")
def admin_update_review(
    rid: int,
    payload: AdminReviewPatch,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    r = db.query(Review).filter(Review.id == rid).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found")
    if payload.approved is not None:
        r.approved = payload.approved
    if payload.admin_reply is not None:
        r.admin_reply = payload.admin_reply.strip()
    db.commit()
    db.refresh(r)
    invalidate_reviews(r.product_id)
    return serialize_review(r)


@router.delete("/reviews/{rid}")
def admin_delete_review(rid: int, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    r = db.query(Review).filter(Review.id == rid).first()
    pid = r.product_id if r else None
    if r:
        db.delete(r)
        db.commit()
        invalidate_reviews(pid)
    return {"ok": True}


# ---------------- COUPONS CRUD ----------------
@router.get("/coupons")
def admin_list_coupons(_: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = db.query(Coupon).order_by(Coupon.created_at.desc()).all()
    return [serialize_coupon(c) for c in rows]


@router.post("/coupons")
def admin_upsert_coupon(payload: CouponUpsert, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    code = payload.code.strip().upper()
    row = db.query(Coupon).filter(Coupon.id == payload.id).first() if payload.id else db.query(Coupon).filter(Coupon.code == code).first()
    if row:
        row.code = code
        row.kind = payload.kind
        row.value = payload.value
        row.min_order = payload.min_order
        row.max_discount = payload.max_discount
        row.usage_limit = payload.usage_limit
        row.expires_at = payload.expires_at
        row.active = payload.active
    else:
        row = Coupon(
            code=code,
            kind=payload.kind,
            value=payload.value,
            min_order=payload.min_order,
            max_discount=payload.max_discount,
            usage_limit=payload.usage_limit,
            expires_at=payload.expires_at,
            active=payload.active,
        )
        db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_dashboard()
    return serialize_coupon(row)


@router.patch("/coupons/{cid}/toggle")
def admin_toggle_coupon(cid: int, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    row = db.query(Coupon).filter(Coupon.id == cid).first()
    if not row:
        raise HTTPException(status_code=404, detail="Coupon not found")
    row.active = not bool(row.active)
    db.commit()
    db.refresh(row)
    invalidate_dashboard()
    return serialize_coupon(row)


@router.delete("/coupons/{cid}")
def admin_delete_coupon(cid: int, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    db.query(Coupon).filter(Coupon.id == cid).delete()
    db.commit()
    invalidate_dashboard()
    return {"ok": True}


# ---------------- ORDERS (PAGINATED + CSV EXPORT) ----------------
@router.get("/orders")
def list_orders(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    status: str = Query("all"),
    q: str = Query(""),
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    all_rows = db.query(Order).order_by(Order.placed_at.desc()).all()
    counts = {
        "new": sum(1 for o in all_rows if o.status == "new"),
        "confirmed": sum(1 for o in all_rows if o.status == "confirmed"),
        "shipped": sum(1 for o in all_rows if o.status == "shipped"),
        "delivered": sum(1 for o in all_rows if o.status == "delivered"),
        "cancelled": sum(1 for o in all_rows if o.status == "cancelled"),
    }
    term = q.strip().lower()
    filtered = []
    for o in all_rows:
        if status == "active" and o.status not in ("new", "confirmed", "shipped"):
            continue
        elif status in ("delivered", "cancelled", "new", "confirmed", "shipped") and o.status != status:
            continue
        if term:
            hay = f"{o.code} {o.customer_name} {o.customer_phone} {(o.address or {}).get('city','')} {o.payment_ref_id or ''}".lower()
            if term not in hay:
                continue
        filtered.append(o)

    total = len(filtered)
    pages = max(1, math.ceil(total / limit))
    start = (page - 1) * limit
    return {
        "items": [serialize_order(o) for o in filtered[start : start + limit]],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "counts": counts,
    }


@router.get("/orders/export")
def export_orders_csv(_: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = db.query(Order).order_by(Order.placed_at.desc()).all()
    buf = io.StringIO()
    buf.write("\ufeff")  # UTF-8 BOM for clean Persian in Excel
    writer = csv.writer(buf)
    writer.writerow(["Code", "Date", "Customer", "Phone", "City", "Address", "Lat", "Lng", "GoogleMaps", "Status", "Method", "Payment", "RefID", "Coupon", "Discount", "Total"])
    for o in rows:
        dt = datetime.fromtimestamp(o.placed_at / 1000, tz=timezone.utc).strftime("%Y-%m-%d %H:%M")
        addr = o.address or {}
        lat, lng = addr.get("lat"), addr.get("lng")
        gmaps = f"https://www.google.com/maps/dir/?api=1&destination={lat},{lng}" if lat is not None and lng is not None else ""
        writer.writerow([
            o.code, dt, o.customer_name, o.customer_phone,
            addr.get("city", ""), addr.get("line", ""),
            lat if lat is not None else "", lng if lng is not None else "", gmaps,
            o.status, o.payment_method, o.payment_status, o.payment_ref_id,
            o.coupon_code, o.discount, o.total,
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=orders.csv"},
    )


@router.patch("/orders/{order_id}")
def update_order(
    order_id: int,
    payload: OrderStatusPatch,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    row = db.query(Order).filter(Order.id == order_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Order not found")
    prev_status = row.status
    row.status = payload.status
    if payload.payment_status is not None:
        row.payment_status = payload.payment_status
    elif payload.status == "delivered" and row.payment_method == "cod":
        row.payment_status = "paid"
    if payload.admin_note is not None:
        row.admin_note = payload.admin_note.strip()
    db.commit()
    db.refresh(row)
    invalidate_order_updated()
    if payload.status != prev_status and payload.status in ("confirmed", "shipped", "delivered", "cancelled"):
        settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
        notify_order_stage(
            stage=payload.status,
            phone=row.customer_phone,
            code=row.code,
            customer_name=row.customer_name,
            total=row.total,
            brand_name=settings.brand_full if settings else "سوپرمارکت ولیعصر",
        )
    return serialize_order(row)


# ---------------- USERS (PAGINATED) ----------------
@router.get("/users")
def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(15, ge=1, le=100),
    q: str = Query(""),
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    all_users = db.query(User).order_by(User.created_at.desc()).all()
    stats = {
        "total": len(all_users),
        "customers": sum(1 for u in all_users if u.role == "customer"),
        "admins": sum(1 for u in all_users if u.role == "admin"),
    }
    term = q.strip().lower()
    filtered = [
        u for u in all_users
        if not term or term in f"{u.name} {u.phone} {u.email or ''} {u.role}".lower()
    ]
    total = len(filtered)
    pages = max(1, math.ceil(total / limit))
    start = (page - 1) * limit
    page_users = filtered[start : start + limit]

    counts = dict(
        db.query(Order.user_id, func.count(Order.id))
        .filter(Order.user_id.isnot(None))
        .group_by(Order.user_id)
        .all()
    )
    spent = dict(
        db.query(Order.user_id, func.coalesce(func.sum(Order.total), 0))
        .filter(Order.user_id.isnot(None), Order.status != "cancelled")
        .group_by(Order.user_id)
        .all()
    )
    out = []
    for u in page_users:
        d = serialize_user(u)
        d["order_count"] = int(counts.get(u.id, 0))
        d["total_spent"] = int(spent.get(u.id, 0))
        out.append(d)

    return {
        "items": out,
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "stats": stats,
    }


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    payload: AdminUserPatch,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    if u.id == admin.id and payload.is_active is False:
        raise HTTPException(status_code=400, detail="Cannot disable your own account")
    if payload.role is not None:
        u.role = payload.role
    if payload.is_active is not None:
        u.is_active = payload.is_active
    if payload.name is not None:
        u.name = payload.name.strip()
    db.commit()
    db.refresh(u)
    invalidate_dashboard()
    return serialize_user(u)


# ---------------- TRAFFIC ----------------
@router.get("/traffic")
def get_traffic(response: Response, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    cached, hit = cache_get("traffic", "summary")
    if hit and isinstance(cached, dict):
        response.headers["X-Cache"] = "HIT"
        return cached

    today_dt = datetime.now(timezone.utc).date()
    day_keys = [(today_dt - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(13, -1, -1)]
    first_day = day_keys[0]
    today_str = day_keys[-1]

    raw_days = dict(
        db.query(TrafficHit.day, func.sum(TrafficHit.hits))
        .filter(TrafficHit.day >= first_day)
        .group_by(TrafficHit.day)
        .all()
    )
    days = [{"day": d, "hits": int(raw_days.get(d, 0) or 0)} for d in day_keys]
    total_hits = int(db.query(func.coalesce(func.sum(TrafficHit.hits), 0)).scalar() or 0)
    today_hits = int(raw_days.get(today_str, 0) or 0)
    last_7_hits = sum(x["hits"] for x in days[-7:])
    last_14_hits = sum(x["hits"] for x in days)
    avg_daily = round(last_14_hits / 14, 1) if last_14_hits else 0
    peak_day = max(days, key=lambda x: x["hits"]) if days else {"day": today_str, "hits": 0}

    by_route = (
        db.query(TrafficHit.route_key, func.sum(TrafficHit.hits))
        .group_by(TrafficHit.route_key)
        .order_by(func.sum(TrafficHit.hits).desc())
        .limit(12)
        .all()
    )
    route_denom = max(1, sum(int(h or 0) for _, h in by_route))
    routes = [{"route": r, "hits": int(h or 0), "share": round((int(h or 0) / route_denom) * 100)} for r, h in by_route]

    by_device = (
        db.query(TrafficHit.device, func.sum(TrafficHit.hits))
        .group_by(TrafficHit.device)
        .order_by(func.sum(TrafficHit.hits).desc())
        .limit(8)
        .all()
    )
    dev_denom = max(1, sum(int(h or 0) for _, h in by_device))
    devices = [{"device": (d or "Unknown"), "hits": int(h or 0), "share": round((int(h or 0) / dev_denom) * 100)} for d, h in by_device]

    out = {
        "total_hits": total_hits,
        "today_hits": today_hits,
        "last_7_hits": last_7_hits,
        "avg_daily": avg_daily,
        "peak_day": peak_day,
        "days": days,
        "routes": routes,
        "devices": devices,
    }
    cache_set("traffic", out, ttl=CACHE_TTL_TRAFFIC, identifier="summary")
    response.headers["X-Cache"] = "MISS"
    return out


# ---------------- WHITE-LABEL SETTINGS ----------------
@router.put("/settings")
def update_settings(
    payload: SettingsPatch,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    s = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
    if not s:
        s = StoreSettings(id=1)
        db.add(s)
    s.brand_name = payload.brand_name.strip() or "TIFFANY"
    s.brand_sub = payload.brand_sub.strip()
    s.brand_full = payload.brand_full.strip() or s.brand_name
    s.brand_tagline = payload.brand_tagline.model_dump()
    s.order_prefix = payload.order_prefix.strip().upper() or "TF-"
    s.currency_label = payload.currency_label.model_dump()
    s.logo_url = payload.logo_url.strip()
    s.accent_primary = payload.accent_primary.strip() or "#6F4E37"
    s.accent_secondary = payload.accent_secondary.strip() or "#A88B6C"
    s.store_open = payload.store_open
    s.delivery_days = payload.delivery_days
    s.shipping_cost = payload.shipping_cost
    s.free_shipping_threshold = payload.free_shipping_threshold
    s.instagram = payload.instagram.strip().lstrip("@")
    s.instagram_url = payload.instagram_url.strip()
    s.email = payload.email.strip()
    s.stores = payload.stores
    s.announcement_enabled = payload.announcement_enabled
    s.announcement_text = payload.announcement_text.model_dump()
    s.auto_approve_reviews = payload.auto_approve_reviews
    s.enable_stories = payload.enable_stories
    s.enable_reviews = payload.enable_reviews
    s.enable_coupons = payload.enable_coupons
    s.enable_cod = payload.enable_cod
    s.enable_delivery_slot = payload.enable_delivery_slot
    s.free_shipping_every_n_orders = max(0, int(payload.free_shipping_every_n_orders or 0))
    s.schedule_enabled = bool(payload.schedule_enabled)
    s.open_time = (payload.open_time or '08:00').strip()[:8]
    s.close_time = (payload.close_time or '23:30').strip()[:8]
    db.commit()
    db.refresh(s)
    invalidate_settings()
    return serialize_settings(s)


# ---------------- BANNERS & HERO SLIDER ----------------
@router.post("/upload-banner")
async def upload_banner_photo(
    file: UploadFile = File(...),
    slot: str = Query("hero"),
    _: User = Depends(get_current_admin),
):
    return await save_banner_photo(file, slot=slot)


@router.get("/banners")
def list_banners(_: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    rows = db.query(Banner).order_by(Banner.slot.asc(), Banner.sort_order.asc(), Banner.id.asc()).all()
    return [serialize_banner(b) for b in rows]


@router.post("/banners")
def upsert_banner(
    payload: BannerUpsert,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if payload.id:
        row = db.query(Banner).filter(Banner.id == payload.id).first()
        if not row:
            raise HTTPException(status_code=404, detail="Banner not found")
        row.slot = payload.slot
        row.title = payload.title.strip()
        row.img = payload.img.strip()
        row.href = payload.href.strip() or "/shop"
        row.visible = payload.visible
        row.sort_order = payload.sortOrder
    else:
        cnt = db.query(Banner).filter(Banner.slot == payload.slot).count()
        row = Banner(
            slot=payload.slot,
            title=payload.title.strip(),
            img=payload.img.strip(),
            href=payload.href.strip() or "/shop",
            visible=payload.visible,
            sort_order=payload.sortOrder if payload.sortOrder else cnt,
        )
        db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_banner(row)


@router.patch("/banners/{bid}/visible")
def toggle_banner_visible(
    bid: int,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    row = db.query(Banner).filter(Banner.id == bid).first()
    if not row:
        raise HTTPException(status_code=404, detail="Banner not found")
    row.visible = not bool(row.visible)
    db.commit()
    db.refresh(row)
    invalidate_catalog()
    return serialize_banner(row)


@router.delete("/banners/{bid}")
def delete_banner(bid: int, _: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    db.query(Banner).filter(Banner.id == bid).delete()
    db.commit()
    invalidate_catalog()
    return {"ok": True}


@router.post("/banners/reset")
def reset_banners(_: User = Depends(get_current_admin), db: Session = Depends(get_db)):
    seed_all(db, force_banners=True)
    invalidate_catalog()
    return {"ok": True}


# ---------------- SYSTEM HEALTH & REDIS CACHE MANAGEMENT ----------------
@router.get("/system/status")
def admin_system_status(_: User = Depends(get_current_admin)):
    return {
        "database": check_db_health(),
        "redis": get_cache_stats(),
        "sms": get_sms_status(),
    }


@router.post("/cache/flush")
def admin_flush_cache(_: User = Depends(get_current_admin)):
    return flush_all_cache()
