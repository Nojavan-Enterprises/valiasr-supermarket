from .store_hours import compute_store_availability
from ..models.entities import Banner, Category, ChatMessage, ChatSession, Collection, Coupon, Order, Product, Review, StoreSettings, Story, SupportTicket, TicketMessage, User

DEFAULT_TAGLINE = {
    "fa": "تازه‌ترین اقلام روزانه با ارسال فوری زیر ۴۵ دقیقه در محدوده ولیعصر",
    "en": "Fresh daily groceries delivered in under 45 minutes across Valiasr",
    "tr": "Valiasr bölgesinde 45 dakikada taze market teslimatı",
}
DEFAULT_CURRENCY = {"fa": "تومان", "en": "Toman", "tr": "Toman"}
DEFAULT_ANNOUNCEMENT = {
    "fa": "ارسال فوری زیر ۴۵ دقیقه · ارسال رایگان خریدهای بالای ۳۰۰ هزار تومان · کد تخفیف VALIASR10",
    "en": "Express delivery under 45 mins · Free shipping over 300,000 Toman · Code: VALIASR10",
    "tr": "45 dakikada hızlı teslimat · 300.000 Toman üzeri ücretsiz kargo · Kod: VALIASR10",
}


def serialize_user(u: User) -> dict:
    return {
        "id": u.id,
        "phone": u.phone,
        "email": u.email or "",
        "role": u.role,
        "name": u.name or "",
        "avatar": u.avatar or "",
        "fit": u.fit or {"bust": "", "waist": "", "hip": "", "height": ""},
        "address": u.address or {"line": "", "city": "", "postal": ""},
        "wishlist": list(u.wishlist or []),
        "bag": list(u.bag or []),
        "is_active": bool(u.is_active),
        "created_at": u.created_at,
        "last_login_at": u.last_login_at,
    }


def serialize_collection(c: Collection) -> dict:
    return {
        "id": c.id,
        "name": c.name,
        "season": c.season or {},
        "accent": c.accent,
        "accent2": c.accent2,
        "img": c.img,
        "lede": c.lede or {},
        "body": c.body or {},
        "sortOrder": c.sort_order,
    }


def serialize_category(c: Category) -> dict:
    return {
        "id": c.id,
        "name": c.name or {},
        "img": c.img or "",
        "sortOrder": c.sort_order,
    }


def serialize_product(p: Product, rating_map: dict[str, tuple[float, int]] | None = None) -> dict:
    avg, cnt = (rating_map or {}).get(p.id, (0.0, 0))
    return {
        "id": p.id,
        "name": p.name or {},
        "cat": p.cat,
        "col": p.col or "",
        "brand": p.brand or "",
        "unit": p.unit or "۱ عدد",
        "price": p.price,
        "comparePrice": int(p.compare_price or 0),
        "discountPercent": int(
            p.discount_percent
            if getattr(p, "discount_percent", 0)
            else (
                round(((p.compare_price - p.price) / p.compare_price) * 100)
                if p.compare_price and p.compare_price > p.price > 0
                else 0
            )
        ),
        "stockQty": int(p.stock_qty if p.stock_qty is not None else 50),
        "isAmazing": bool(p.is_amazing),
        "images": list(p.images or []),
        "sizes": list(p.sizes or ["OS"]),
        "soldout": list(p.soldout or []),
        "fit": p.fit or "true",
        "badge": p.badge or "",
        "colours": list(p.colours or []),
        "note": p.note or {},
        "detail": p.detail or {},
        "fabric": p.fabric or {},
        "care": p.care or {},
        "visible": bool(p.visible),
        "sortOrder": p.sort_order,
        "avgRating": round(float(avg), 1) if cnt else 0.0,
        "reviewCount": int(cnt),
    }


def serialize_review(r: Review, product_name: dict | None = None) -> dict:
    out = {
        "id": r.id,
        "product_id": r.product_id,
        "user_id": r.user_id,
        "author_name": r.author_name,
        "author_avatar": r.author_avatar or "",
        "rating": int(r.rating),
        "title": r.title or "",
        "body": r.body or "",
        "verified_purchase": bool(r.verified_purchase),
        "approved": bool(r.approved),
        "admin_reply": r.admin_reply or "",
        "created_at": r.created_at,
    }
    if product_name is not None:
        out["product_name"] = product_name
    return out


def serialize_coupon(c: Coupon) -> dict:
    return {
        "id": c.id,
        "code": c.code,
        "kind": c.kind,
        "value": c.value,
        "min_order": c.min_order,
        "max_discount": c.max_discount,
        "usage_limit": c.usage_limit,
        "used_count": c.used_count,
        "expires_at": c.expires_at,
        "active": bool(c.active),
        "created_at": c.created_at,
    }




def serialize_banner(b: Banner) -> dict:
    return {
        "id": b.id,
        "slot": b.slot,
        "title": b.title or "",
        "img": b.img,
        "href": b.href or "/shop",
        "visible": bool(b.visible),
        "sortOrder": int(b.sort_order or 0),
        "created_at": b.created_at,
    }


def serialize_story(s: Story) -> dict:
    return {
        "id": s.id,
        "col": s.col or "",
        "img": s.img,
        "title": s.title or {},
        "caption": s.caption or {},
        "items": list(s.items or []),
        "visible": bool(s.visible),
        "sortOrder": s.sort_order,
    }


def serialize_order(o: Order) -> dict:
    return {
        "id": o.id,
        "code": o.code,
        "user_id": o.user_id,
        "placed": o.placed_at,
        "status": o.status,
        "customer_name": o.customer_name,
        "customer_phone": o.customer_phone,
        "customer_email": o.customer_email,
        "address": o.address or {},
        "items": list(o.items or []),
        "subtotal": o.subtotal,
        "coupon_code": o.coupon_code or "",
        "discount": int(o.discount or 0),
        "shipping": o.shipping,
        "total": o.total,
        "note": o.note or "",
        "admin_note": o.admin_note or "",
        "delivery_slot": o.delivery_slot or "",
        "payment_method": o.payment_method or "online",
        "payment_status": o.payment_status or "unpaid",
        "idempotency_key": o.idempotency_key or "",
        "payment_gateway": o.payment_gateway or "zarinpal_sandbox",
        "payment_authority": o.payment_authority or "",
        "payment_ref_id": o.payment_ref_id or "",
        "payment_card_pan": o.payment_card_pan or "",
        "paid_at": o.paid_at,
    }


def serialize_settings(s: StoreSettings) -> dict:
    avail = compute_store_availability(s)
    return {
        "brand_name": s.brand_name or "سوپرمارکت ولیعصر",
        "brand_sub": s.brand_sub or "VALIASR SUPERMARKET",
        "brand_full": s.brand_full or "سوپرمارکت ولیعصر",
        "brand_tagline": s.brand_tagline or DEFAULT_TAGLINE,
        "order_prefix": s.order_prefix or "VL-",
        "currency_label": s.currency_label or DEFAULT_CURRENCY,
        "logo_url": s.logo_url or "",
        "accent_primary": s.accent_primary or "#EA4C2B",
        "accent_secondary": s.accent_secondary or "#A88B6C",
        "store_open": bool(s.store_open),
        "delivery_days": s.delivery_days,
        "shipping_cost": s.shipping_cost,
        "free_shipping_threshold": int(s.free_shipping_threshold or 0),
        "instagram": s.instagram,
        "instagram_url": s.instagram_url,
        "email": s.email,
        "stores": list(s.stores or []),
        "announcement_enabled": bool(s.announcement_enabled),
        "announcement_text": s.announcement_text or DEFAULT_ANNOUNCEMENT,
        "auto_approve_reviews": bool(s.auto_approve_reviews),
        "enable_stories": bool(s.enable_stories),
        "enable_reviews": bool(s.enable_reviews),
        "enable_coupons": bool(s.enable_coupons),
        "enable_cod": bool(getattr(s, "enable_cod", True)),
        "enable_delivery_slot": bool(getattr(s, "enable_delivery_slot", False)),
        "free_shipping_every_n_orders": int(getattr(s, "free_shipping_every_n_orders", 4) or 0),
        "schedule_enabled": avail["schedule_enabled"],
        "open_time": avail["open_time"],
        "close_time": avail["close_time"],
        "is_open_now": avail["is_open_now"],
        "closed_reason": avail["closed_reason"],
        "tehran_time": avail["tehran_time"],
    }


def serialize_ticket_message(m: TicketMessage) -> dict:
    return {
        "id": m.id,
        "ticket_id": m.ticket_id,
        "sender_id": m.sender_id,
        "sender_role": m.sender_role,
        "sender_name": m.sender_name or "",
        "body": m.body,
        "created_at": m.created_at,
    }


def serialize_ticket(t: SupportTicket, messages: list[TicketMessage] | None = None, message_count: int | None = None) -> dict:
    out = {
        "id": t.id,
        "code": t.code,
        "user_id": t.user_id,
        "customer_name": t.customer_name or "",
        "customer_phone": t.customer_phone or "",
        "subject": t.subject,
        "category": t.category,
        "order_code": t.order_code or "",
        "priority": t.priority,
        "status": t.status,
        "created_at": t.created_at,
        "updated_at": t.updated_at,
    }
    if message_count is not None:
        out["message_count"] = int(message_count)
    if messages is not None:
        out["messages"] = [serialize_ticket_message(m) for m in messages]
    return out


def serialize_chat_message(m: ChatMessage, session_key: str = "") -> dict:
    return {
        "id": m.id,
        "session_id": m.session_id,
        "session_key": session_key,
        "sender_role": m.sender_role,
        "sender_name": m.sender_name or "",
        "body": m.body,
        "created_at": m.created_at,
    }


def serialize_chat_session(s: ChatSession, online: bool = False) -> dict:
    return {
        "id": s.id,
        "session_key": s.session_key,
        "user_id": s.user_id,
        "visitor_name": s.visitor_name or "",
        "visitor_phone": s.visitor_phone or "",
        "status": s.status,
        "unread_admin": int(s.unread_admin or 0),
        "unread_user": int(s.unread_user or 0),
        "last_message": s.last_message or "",
        "last_message_at": s.last_message_at,
        "created_at": s.created_at,
        "online": online,
    }
