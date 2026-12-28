import secrets
from fastapi import APIRouter, Depends, Header, HTTPException, Response
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..core.cache import invalidate_order_created
from ..core.database import get_db
from ..core.security import get_optional_user
from ..models.entities import Coupon, Order, PaymentSession, StoreSettings, User, now_ms
from ..schemas.dto import ZarinpalInitiateIn, ZarinpalVerifyIn
from ..services.idempotency import acquire_idempotency, complete_idempotency, fail_idempotency
from ..services.serializers import serialize_order, serialize_user
from ..services.sms import notify_order_stage
from ..services.zarinpal import request_payment, verify_payment
from .auth import normalize_phone
from .coupons import evaluate_coupon
from ..services.store_hours import compute_loyalty_shipping
from .orders import _assert_store_can_accept_order, _build_validated_items, _deduct_stock, _gen_code

router = APIRouter(prefix="/api/payments/zarinpal", tags=["payments"])


@router.post("/initiate")
async def initiate_zarinpal_checkout(
    payload: ZarinpalInitiateIn,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Idempotent ZarinPal Checkout Initiation.
    - Uses `Idempotency-Key` so double-clicking "Pay Online" returns the SAME ZarinPal authority & payment URL
      rather than creating multiple payment sessions.
    - Never creates an Order until ZarinPal confirms payment in `/verify`.
    """
    if not payload.items:
        raise HTTPException(status_code=400, detail="سبد خرید خالی است")

    settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
    _assert_store_can_accept_order(settings, payload.delivery_slot)

    fingerprint_data = {
        "user_id": user.id if user else None,
        "customer_phone": normalize_phone(payload.customer_phone),
        "address": payload.address.model_dump(),
        "delivery_slot": payload.delivery_slot,
        "coupon_code": payload.coupon_code.strip().upper(),
        "items": [i.model_dump() for i in payload.items],
        "payment_method": "online",
    }

    idem_rec, cached = acquire_idempotency(
        db,
        key=idempotency_key,
        scope="zarinpal_initiate",
        payload=fingerprint_data,
        user_id=user.id if user else None,
    )
    if cached is not None:
        # Ensure the cached PaymentSession still exists and hasn't been cancelled/expired
        cached_sess = db.query(PaymentSession).filter(PaymentSession.token == cached.get("session")).first()
        if cached_sess and cached_sess.expires_at > now_ms():
            response.headers["Idempotency-Replayed"] = "true"
            return {**cached, "idempotent_replay": True}

    try:
        now = now_ms()
        db.query(PaymentSession).filter(PaymentSession.expires_at < now).delete()

        subtotal, order_items = _build_validated_items(db, payload.items)

        coupon_code = ""
        discount = 0
        if payload.coupon_code and payload.coupon_code.strip():
            if settings and not settings.enable_coupons:
                raise HTTPException(status_code=400, detail="کد تخفیف غیرفعال است")
            coupon, discount = evaluate_coupon(db, payload.coupon_code, subtotal)
            coupon_code = coupon.code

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

        session_token = f"PS-{secrets.token_hex(10).upper()}"
        brand_full = settings.brand_full if settings else "سوپرمارکت ولیعصر"
        phone_norm = normalize_phone(payload.customer_phone)

        res = await request_payment(
            reference_id=session_token,
            amount_toman=total,
            description=f"پرداخت سفارش {brand_full}",
            callback_param="session",
            callback_base_url=payload.callback_base_url,
            mobile=phone_norm,
            email=payload.customer_email.strip(),
        )

        session_payload = {
            "customer_name": payload.customer_name.strip(),
            "customer_phone": phone_norm,
            "customer_email": payload.customer_email.strip(),
            "address": payload.address.model_dump(),
            "delivery_slot": payload.delivery_slot.strip(),
            "items": order_items,
            "subtotal": subtotal,
            "coupon_code": coupon_code,
            "discount": discount,
            "shipping": shipping,
            "total": total,
            "note": payload.note.strip(),
        }

        ps = PaymentSession(
            token=session_token,
            user_id=user.id if user else None,
            payload=session_payload,
            authority=res["authority"],
            gateway=res["mode"],
            amount=total,
            idempotency_key=idempotency_key.strip()[:128] if (idempotency_key and idempotency_key.strip()) else None,
            created_at=now,
            expires_at=now + 60 * 60_000,
        )
        db.add(ps)
        db.commit()

        result = {
            "session": session_token,
            "authority": res["authority"],
            "payment_url": res["payment_url"],
            "mode": res["mode"],
            "amount": total,
            "idempotent_replay": False,
        }
        complete_idempotency(db, idem_rec, result, 200)
        return result
    except HTTPException:
        fail_idempotency(db, idem_rec)
        raise
    except Exception as exc:
        fail_idempotency(db, idem_rec)
        raise HTTPException(status_code=502, detail=f"خطای درگاه پرداخت: {exc}")


@router.post("/verify")
async def verify_zarinpal_payment(
    payload: ZarinpalVerifyIn,
    response: Response,
    db: Session = Depends(get_db),
):
    """
    Idempotent ZarinPal Callback Verification.
    Uses `verify:{authority}` as an atomic idempotency lock + `Order.payment_authority` check.
    - Page refreshes or duplicate gateway webhooks ALWAYS replay the single verified order cleanly.
    - Cancelled / failed payments delete the session and NEVER create an order.
    """
    authority = payload.authority.strip()

    # Fast-path idempotency: already paid order with this authority
    existing_paid = (
        db.query(Order)
        .filter(Order.payment_authority == authority, Order.payment_status == "paid")
        .first()
    )
    if existing_paid:
        u = db.query(User).filter(User.id == existing_paid.user_id).first() if existing_paid.user_id else None
        if u and u.bag:
            u.bag = []
            db.commit()
            db.refresh(u)
        response.headers["Idempotency-Replayed"] = "true"
        return {
            "ok": True,
            "already_paid": True,
            "idempotent_replay": True,
            "ref_id": existing_paid.payment_ref_id,
            "card_pan": existing_paid.payment_card_pan,
            "order": serialize_order(existing_paid),
            "user": serialize_user(u) if u else None,
        }

    # Acquire atomic idempotency lock keyed on authority
    verify_key = f"verify:{authority}"
    idem_rec, cached = acquire_idempotency(
        db,
        key=verify_key,
        scope="zarinpal_verify",
        payload={"authority": authority, "status": payload.status.upper()},
    )
    if cached is not None:
        response.headers["Idempotency-Replayed"] = "true"
        return {**cached, "idempotent_replay": True}

    try:
        ps = None
        if payload.session:
            ps = db.query(PaymentSession).filter(PaymentSession.token == payload.session.strip()).first()
        if not ps:
            ps = db.query(PaymentSession).filter(PaymentSession.authority == authority).first()

        if not ps:
            fail_idempotency(db, idem_rec)
            raise HTTPException(status_code=404, detail="نشست پرداخت یافت نشد یا منقضی شده است")

        # User cancelled at gateway -> delete temporary session, DO NOT create any Order!
        if payload.status.upper() != "OK":
            db.delete(ps)
            db.commit()
            out = {"ok": False, "reason": "cancelled", "order": None, "idempotent_replay": False}
            complete_idempotency(db, idem_rec, out, 200)
            return out

        if ps.authority and ps.authority != authority:
            fail_idempotency(db, idem_rec)
            raise HTTPException(status_code=400, detail="عدم تطابق شناسه تراکنش")

        res = await verify_payment(authority=authority, amount_toman=ps.amount)
        if not res.get("verified"):
            db.delete(ps)
            db.commit()
            out = {
                "ok": False,
                "reason": "failed",
                "detail": res.get("detail", "تأیید تراکنش ناموفق بود"),
                "order": None,
                "idempotent_replay": False,
            }
            complete_idempotency(db, idem_rec, out, 200)
            return out

        # Payment verified! Atomically create the Order, decrement stock & coupon, clear user bag.
        data = ps.payload or {}
        settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
        prefix = settings.order_prefix if settings else "VL-"
        now = now_ms()

        order = Order(
            code=_gen_code(db, prefix),
            user_id=ps.user_id,
            placed_at=now,
            status="new",
            payment_method="online",
            payment_status="paid",
            payment_gateway=ps.gateway,
            payment_authority=authority,
            payment_ref_id=res.get("ref_id", ""),
            payment_card_pan=res.get("card_pan", ""),
            paid_at=now,
            customer_name=data.get("customer_name", ""),
            customer_phone=data.get("customer_phone", ""),
            customer_email=data.get("customer_email", ""),
            address=data.get("address", {}),
            delivery_slot=data.get("delivery_slot", ""),
            items=data.get("items", []),
            subtotal=int(data.get("subtotal", 0)),
            coupon_code=data.get("coupon_code", ""),
            discount=int(data.get("discount", 0)),
            shipping=int(data.get("shipping", 0)),
            total=int(data.get("total", ps.amount)),
            note=data.get("note", ""),
            idempotency_key=ps.idempotency_key if (ps.idempotency_key and ps.idempotency_key.strip()) else None,
        )
        db.add(order)
        _deduct_stock(db, data.get("items", []))

        if order.coupon_code:
            coupon = db.query(Coupon).filter(Coupon.code == order.coupon_code).first()
            if coupon:
                coupon.used_count = (coupon.used_count or 0) + 1

        updated_user = None
        if ps.user_id:
            u = db.query(User).filter(User.id == ps.user_id).first()
            if u:
                u.bag = []
                if data.get("address"):
                    u.address = data["address"]
                if not u.name and data.get("customer_name"):
                    u.name = data["customer_name"]
                updated_user = u

        db.delete(ps)
        db.commit()
        db.refresh(order)
        if updated_user:
            db.refresh(updated_user)

        out = {
            "ok": True,
            "idempotent_replay": False,
            "ref_id": order.payment_ref_id,
            "card_pan": order.payment_card_pan,
            "order": serialize_order(order),
            "user": serialize_user(updated_user) if updated_user else None,
        }
        complete_idempotency(db, idem_rec, out, 200)
        invalidate_order_created()
        notify_order_stage(
            stage="order_paid_online",
            phone=order.customer_phone,
            code=order.code,
            customer_name=order.customer_name,
            total=order.total,
            ref_id=order.payment_ref_id,
            delivery_slot=order.delivery_slot,
            brand_name=settings.brand_full if settings else "سوپرمارکت ولیعصر",
        )
        return out
    except IntegrityError:
        db.rollback()
        existing = db.query(Order).filter(Order.payment_authority == authority).first()
        if existing:
            response.headers["Idempotency-Replayed"] = "true"
            return {
                "ok": True,
                "already_paid": True,
                "idempotent_replay": True,
                "ref_id": existing.payment_ref_id,
                "card_pan": existing.payment_card_pan,
                "order": serialize_order(existing),
                "user": None,
            }
        fail_idempotency(db, idem_rec)
        raise HTTPException(status_code=409, detail="تراکنش تکراری شناسایی شد")
    except HTTPException:
        raise
    except Exception as exc:
        fail_idempotency(db, idem_rec)
        raise HTTPException(status_code=500, detail=str(exc))
