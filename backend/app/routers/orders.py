import math
import secrets
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..core.cache import cache_get, cache_set, hash_params, invalidate_order_created
from ..core.config import CACHE_TTL_SHIPPING
from ..core.database import get_db
from ..core.security import get_current_user, get_optional_user
from ..models.entities import Coupon, Order, Product, StoreSettings, User, now_ms
from ..schemas.dto import OrderCreate
from ..services.idempotency import acquire_idempotency, complete_idempotency, fail_idempotency
from ..services.serializers import serialize_order, serialize_user
from ..services.sms import notify_order_stage
from ..services.store_hours import compute_loyalty_shipping, compute_store_availability
from .auth import normalize_phone
from .coupons import evaluate_coupon

router = APIRouter(prefix="/api/orders", tags=["orders"])


def _gen_code(db: Session, prefix: str = "VL-") -> str:
    pfx = (prefix or "VL-").strip().upper()
    for _ in range(20):
        code = f"{pfx}{10000 + secrets.randbelow(89999)}"
        if not db.query(Order).filter(Order.code == code).first():
            return code
    return f"{pfx}{secrets.token_hex(3).upper()}"


def _build_validated_items(db: Session, items_in) -> tuple[int, list[dict]]:
    subtotal = 0
    order_items = []
    for ln in items_in:
        prod = db.query(Product).filter(Product.id == ln.id, Product.visible == True).first()  # noqa: E712
        if not prod:
            raise HTTPException(status_code=400, detail=f"کالا در دسترس نیست: {ln.id}")
        if (prod.stock_qty is not None and prod.stock_qty < ln.qty) or ln.size in (prod.soldout or []):
            raise HTTPException(status_code=400, detail=f"موجودی کالا کافی نیست: {(prod.name or {}).get('fa', ln.id)}")
        subtotal += prod.price * ln.qty
        order_items.append(
            {
                "id": prod.id,
                "name": prod.name,
                "unit": prod.unit or "۱ عدد",
                "img": (prod.images or [""])[0],
                "size": ln.size or prod.unit or "OS",
                "colour": ln.colour or "#1D9A56",
                "qty": ln.qty,
                "price": prod.price,
            }
        )
    return subtotal, order_items


def _deduct_stock(db: Session, order_items: list[dict]) -> None:
    for it in order_items:
        prod = db.query(Product).filter(Product.id == it["id"]).first()
        if prod and prod.stock_qty is not None:
            prod.stock_qty = max(0, prod.stock_qty - int(it.get("qty", 1)))



def _assert_store_can_accept_order(settings: StoreSettings | None, delivery_slot: str = "") -> None:
    avail = compute_store_availability(settings)
    if avail["is_open_now"]:
        return
    if avail["closed_reason"] == "manual":
        raise HTTPException(status_code=400, detail="ثبت سفارش آنلاین موقتاً توسط مدیریت متوقف شده است")
    # Outside working hours: allow scheduled future delivery if delivery slot picker is enabled and not express
    slot_clean = (delivery_slot or "").strip()
    if settings and getattr(settings, "enable_delivery_slot", False) and slot_clean and "فوری" not in slot_clean:
        return
    raise HTTPException(
        status_code=400,
        detail=f"فروشگاه در حال حاضر بسته است. ساعت کاری: {avail['open_time']} تا {avail['close_time']}",
    )


@router.get("/shipping-status")
def get_shipping_status(
    response: Response,
    phone: str = Query(default=""),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    eff_phone = normalize_phone(phone) if phone.strip() else (user.phone if user else "")
    ident = hash_params({"u": user.id if user else 0, "p": eff_phone})
    cached, hit = cache_get("shipping", ident)
    if hit and isinstance(cached, dict):
        response.headers["X-Cache"] = "HIT"
        return cached

    settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
    loyalty = compute_loyalty_shipping(
        db,
        settings,
        user_id=user.id if user else None,
        phone=eff_phone,
    )
    cache_set("shipping", loyalty, ttl=CACHE_TTL_SHIPPING, identifier=ident)
    response.headers["X-Cache"] = "MISS"
    return loyalty


@router.post("/cod")
def create_cod_order(
    payload: OrderCreate,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Idempotent Cash/Card-on-Delivery (پرداخت درب منزل) Order Creation.
    Double-clicking or network retries with the same `Idempotency-Key` replay the exact order
    without creating duplicate orders, deducting stock twice, or burning coupons twice.
    """
    if not payload.items:
        raise HTTPException(status_code=400, detail="سبد خرید خالی است")

    settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
    _assert_store_can_accept_order(settings, payload.delivery_slot)
    if settings and not getattr(settings, "enable_cod", True):
        raise HTTPException(status_code=400, detail="پرداخت درب منزل در حال حاضر غیرفعال است")

    fingerprint_data = {
        "user_id": user.id if user else None,
        "customer_phone": normalize_phone(payload.customer_phone),
        "address": payload.address.model_dump(),
        "delivery_slot": payload.delivery_slot,
        "coupon_code": payload.coupon_code.strip().upper(),
        "items": [i.model_dump() for i in payload.items],
        "payment_method": "cod",
    }

    idem_rec, cached = acquire_idempotency(
        db,
        key=idempotency_key,
        scope="cod_order",
        payload=fingerprint_data,
        user_id=user.id if user else None,
    )
    if cached is not None:
        response.headers["Idempotency-Replayed"] = "true"
        return {**cached, "idempotent_replay": True}

    try:
        subtotal, order_items = _build_validated_items(db, payload.items)

        coupon_code = ""
        discount = 0
        if payload.coupon_code and payload.coupon_code.strip():
            if settings and not settings.enable_coupons:
                raise HTTPException(status_code=400, detail="کد تخفیف غیرفعال است")
            coupon, discount = evaluate_coupon(db, payload.coupon_code, subtotal)
            coupon_code = coupon.code
            coupon.used_count = (coupon.used_count or 0) + 1

        after_discount = max(0, subtotal - discount)
        shipping = settings.shipping_cost if settings else 25000
        threshold = int(settings.free_shipping_threshold or 0) if settings else 300000
        loyalty = compute_loyalty_shipping(
            db,
            settings,
            user_id=user.id if user else None,
            phone=payload.customer_phone,
        )
        if loyalty["free_shipping_eligible"] or (threshold > 0 and after_discount >= threshold):
            shipping = 0

        total = after_discount + shipping
        prefix = settings.order_prefix if settings else "VL-"
        now = now_ms()

        order = Order(
            code=_gen_code(db, prefix),
            user_id=user.id if user else None,
            placed_at=now,
            status="new",
            payment_method="cod",
            payment_status="cod_pending",
            payment_gateway="cod",
            customer_name=payload.customer_name.strip(),
            customer_phone=normalize_phone(payload.customer_phone),
            customer_email=payload.customer_email.strip(),
            address=payload.address.model_dump(),
            items=order_items,
            subtotal=subtotal,
            coupon_code=coupon_code,
            discount=discount,
            shipping=shipping,
            total=total,
            delivery_slot=payload.delivery_slot.strip(),
            note=payload.note.strip(),
            idempotency_key=idempotency_key.strip()[:128] if (idempotency_key and idempotency_key.strip()) else None,
        )
        db.add(order)
        _deduct_stock(db, order_items)

        updated_user = None
        if user:
            user.bag = []
            user.address = payload.address.model_dump()
            if not user.name and payload.customer_name.strip():
                user.name = payload.customer_name.strip()
            updated_user = user

        db.commit()
        db.refresh(order)
        if updated_user:
            db.refresh(updated_user)

        result = {
            "ok": True,
            "idempotent_replay": False,
            "order": serialize_order(order),
            "user": serialize_user(updated_user) if updated_user else None,
        }
        complete_idempotency(db, idem_rec, result, 200)
        invalidate_order_created()
        notify_order_stage(
            stage="order_placed_cod",
            phone=order.customer_phone,
            code=order.code,
            customer_name=order.customer_name,
            total=order.total,
            delivery_slot=order.delivery_slot,
            brand_name=settings.brand_full if settings else "سوپرمارکت ولیعصر",
        )
        return result
    except IntegrityError:
        db.rollback()
        if idempotency_key:
            existing_order = db.query(Order).filter(Order.idempotency_key == idempotency_key.strip()).first()
            if existing_order:
                response.headers["Idempotency-Replayed"] = "true"
                return {"ok": True, "idempotent_replay": True, "order": serialize_order(existing_order), "user": None}
        fail_idempotency(db, idem_rec)
        raise HTTPException(status_code=409, detail="سفارش تکراری شناسایی شد.")
    except HTTPException:
        fail_idempotency(db, idem_rec)
        raise
    except Exception as exc:
        fail_idempotency(db, idem_rec)
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/mine")
def my_orders(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    status: str = Query("all"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    base_q = db.query(Order).filter(
        (Order.user_id == user.id) | (Order.customer_phone == user.phone)
    )
    all_rows = base_q.order_by(Order.placed_at.desc()).all()

    counts = {
        "all": len(all_rows),
        "active": sum(1 for o in all_rows if o.status in ("new", "confirmed", "shipped")),
        "delivered": sum(1 for o in all_rows if o.status == "delivered"),
        "cancelled": sum(1 for o in all_rows if o.status == "cancelled"),
    }

    if status == "active":
        filtered = [o for o in all_rows if o.status in ("new", "confirmed", "shipped")]
    elif status in ("delivered", "cancelled"):
        filtered = [o for o in all_rows if o.status == status]
    else:
        filtered = all_rows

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


@router.get("/track")
def track_order(
    code: str = Query(..., min_length=3),
    phone: str = Query(..., min_length=4),
    db: Session = Depends(get_db),
):
    phone_norm = normalize_phone(phone)
    order = (
        db.query(Order)
        .filter(Order.code == code.strip().upper(), Order.customer_phone == phone_norm)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="سفارشی با این مشخصات یافت نشد")
    return serialize_order(order)
