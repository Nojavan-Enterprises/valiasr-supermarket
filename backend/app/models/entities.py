from datetime import datetime, timezone
from sqlalchemy import BigInteger, Boolean, Column, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from ..core.database import Base


def now_ms() -> int:
    return int(datetime.now(timezone.utc).timestamp() * 1000)


class IdempotencyKey(Base):
    """Tracks idempotent payment & order operations with request hash & cached response replay."""
    __tablename__ = "idempotency_keys"
    __table_args__ = (UniqueConstraint("key", "scope", name="uq_idempotency_key_scope"),)

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(128), nullable=False, index=True)
    scope = Column(String(48), nullable=False, index=True)  # cod_order | zarinpal_initiate | zarinpal_verify
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    request_hash = Column(String(64), nullable=False)
    status = Column(String(24), default="in_progress", nullable=False)  # in_progress | completed | failed
    response_code = Column(Integer, default=200, nullable=False)
    response_body = Column(JSON, nullable=True)
    created_at = Column(BigInteger, default=now_ms, nullable=False)
    updated_at = Column(BigInteger, default=now_ms, nullable=False)
    expires_at = Column(BigInteger, nullable=False, index=True)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String(32), unique=True, nullable=False, index=True)
    email = Column(String(120), unique=True, nullable=True, index=True)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(24), default="customer", nullable=False, index=True)
    name = Column(String(120), default="", nullable=False)
    avatar = Column(String(500), default="", nullable=False)
    fit = Column(JSON, default=lambda: {"bust": "", "waist": "", "hip": "", "height": ""}, nullable=False)
    address = Column(JSON, default=lambda: {"line": "", "city": "تهران", "postal": ""}, nullable=False)
    wishlist = Column(JSON, default=list, nullable=False)
    bag = Column(JSON, default=list, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False)
    last_login_at = Column(BigInteger, default=now_ms, nullable=False)




class PhoneOtp(Base):
    __tablename__ = "phone_otps"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String(32), nullable=False, index=True)
    purpose = Column(String(24), default="register", nullable=False, index=True)  # register | reset
    code = Column(String(16), nullable=False, index=True)
    provider_code = Column(String(16), default="", nullable=False)
    attempts = Column(Integer, default=0, nullable=False)
    expires_at = Column(BigInteger, nullable=False, index=True)
    used = Column(Boolean, default=False, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False, index=True)


class PasswordReset(Base):
    __tablename__ = "password_resets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    code = Column(String(12), nullable=False, index=True)
    expires_at = Column(BigInteger, nullable=False, index=True)
    used = Column(Boolean, default=False, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False)


class Collection(Base):
    __tablename__ = "collections"

    id = Column(String(64), primary_key=True)
    name = Column(String(120), nullable=False)
    season = Column(JSON, default=dict, nullable=False)
    accent = Column(String(16), default="#1D9A56", nullable=False)
    accent2 = Column(String(16), default="#F39C12", nullable=False)
    img = Column(String(240), default="col-amazing", nullable=False)
    lede = Column(JSON, default=dict, nullable=False)
    body = Column(JSON, default=dict, nullable=False)
    sort_order = Column(Integer, default=0, nullable=False)


class Category(Base):
    __tablename__ = "categories"

    id = Column(String(64), primary_key=True)
    name = Column(JSON, default=dict, nullable=False)
    img = Column(String(500), default="", nullable=False)
    sort_order = Column(Integer, default=0, nullable=False)


class Product(Base):
    __tablename__ = "products"

    id = Column(String(80), primary_key=True)
    name = Column(JSON, default=dict, nullable=False)
    cat = Column(String(64), nullable=False, index=True)
    col = Column(String(64), default="fresh-daily", nullable=False, index=True)
    brand = Column(String(80), default="", nullable=False)
    unit = Column(String(64), default="۱ عدد", nullable=False)
    price = Column(Integer, default=0, nullable=False)
    compare_price = Column(Integer, default=0, nullable=False)
    discount_percent = Column(Integer, default=0, nullable=False)
    stock_qty = Column(Integer, default=50, nullable=False)
    is_amazing = Column(Boolean, default=False, nullable=False, index=True)
    images = Column(JSON, default=list, nullable=False)
    sizes = Column(JSON, default=lambda: ["OS"], nullable=False)
    soldout = Column(JSON, default=list, nullable=False)
    fit = Column(String(24), default="true", nullable=False)
    badge = Column(String(24), default="", nullable=False)
    colours = Column(JSON, default=list, nullable=False)
    note = Column(JSON, default=dict, nullable=False)
    detail = Column(JSON, default=dict, nullable=False)
    fabric = Column(JSON, default=dict, nullable=False)
    care = Column(JSON, default=dict, nullable=False)
    visible = Column(Boolean, default=True, nullable=False, index=True)
    sort_order = Column(Integer, default=0, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False)


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(String(80), ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    author_name = Column(String(120), nullable=False)
    author_avatar = Column(String(500), default="", nullable=False)
    rating = Column(Integer, default=5, nullable=False)
    title = Column(String(160), default="", nullable=False)
    body = Column(Text, default="", nullable=False)
    verified_purchase = Column(Boolean, default=False, nullable=False)
    approved = Column(Boolean, default=True, nullable=False, index=True)
    admin_reply = Column(Text, default="", nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False, index=True)


class Coupon(Base):
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(40), unique=True, nullable=False, index=True)
    kind = Column(String(16), default="percent", nullable=False)
    value = Column(Integer, default=10, nullable=False)
    min_order = Column(Integer, default=0, nullable=False)
    max_discount = Column(Integer, default=0, nullable=False)
    usage_limit = Column(Integer, default=0, nullable=False)
    used_count = Column(Integer, default=0, nullable=False)
    expires_at = Column(BigInteger, nullable=True)
    active = Column(Boolean, default=True, nullable=False, index=True)
    created_at = Column(BigInteger, default=now_ms, nullable=False)




class Banner(Base):
    __tablename__ = "banners"

    id = Column(Integer, primary_key=True, index=True)
    slot = Column(String(32), default="hero", nullable=False, index=True)  # hero | promo_top | promo_bottom
    title = Column(String(160), default="", nullable=False)
    img = Column(String(500), nullable=False)
    href = Column(String(300), default="/shop", nullable=False)
    visible = Column(Boolean, default=True, nullable=False, index=True)
    sort_order = Column(Integer, default=0, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False)


class Story(Base):
    __tablename__ = "stories"

    id = Column(String(64), primary_key=True)
    col = Column(String(64), default="amazing", nullable=False, index=True)
    img = Column(String(240), nullable=False)
    title = Column(JSON, default=dict, nullable=False)
    caption = Column(JSON, default=dict, nullable=False)
    items = Column(JSON, default=list, nullable=False)
    visible = Column(Boolean, default=True, nullable=False, index=True)
    sort_order = Column(Integer, default=0, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False)


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(24), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    placed_at = Column(BigInteger, default=now_ms, nullable=False, index=True)
    status = Column(String(24), default="new", nullable=False, index=True)
    customer_name = Column(String(120), default="", nullable=False)
    customer_phone = Column(String(32), default="", nullable=False, index=True)
    customer_email = Column(String(120), default="", nullable=False)
    address = Column(JSON, default=dict, nullable=False)
    items = Column(JSON, default=list, nullable=False)
    subtotal = Column(Integer, default=0, nullable=False)
    coupon_code = Column(String(40), default="", nullable=False)
    discount = Column(Integer, default=0, nullable=False)
    shipping = Column(Integer, default=0, nullable=False)
    total = Column(Integer, default=0, nullable=False)
    delivery_slot = Column(String(80), default="ارسال فوری (۳۰ تا ۴۵ دقیقه)", nullable=False)
    note = Column(Text, default="", nullable=False)
    admin_note = Column(Text, default="", nullable=False)
    payment_method = Column(String(24), default="online", nullable=False, index=True)  # online | cod
    payment_status = Column(String(24), default="unpaid", nullable=False, index=True)  # unpaid | pending | cod_pending | paid | failed
    payment_gateway = Column(String(32), default="zarinpal_sandbox", nullable=False)
    payment_authority = Column(String(120), default="", nullable=False, index=True)
    payment_ref_id = Column(String(64), default="", nullable=False)
    payment_card_pan = Column(String(40), default="", nullable=False)
    paid_at = Column(BigInteger, nullable=True)
    idempotency_key = Column(String(128), unique=True, nullable=True, index=True)


class PaymentSession(Base):
    __tablename__ = "payment_sessions"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(40), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    payload = Column(JSON, default=dict, nullable=False)
    authority = Column(String(120), default="", nullable=False, index=True)
    gateway = Column(String(32), default="zarinpal_sandbox", nullable=False)
    amount = Column(Integer, default=0, nullable=False)
    idempotency_key = Column(String(128), nullable=True, index=True)
    created_at = Column(BigInteger, default=now_ms, nullable=False)
    expires_at = Column(BigInteger, nullable=False, index=True)


class TrafficHit(Base):
    __tablename__ = "traffic_hits"

    id = Column(Integer, primary_key=True, index=True)
    day = Column(String(16), nullable=False, index=True)
    route_key = Column(String(80), nullable=False, index=True)
    device = Column(String(120), default="", nullable=False)
    hits = Column(Integer, default=1, nullable=False)


class NewsletterSubscriber(Base):
    __tablename__ = "newsletter_subscribers"

    id = Column(Integer, primary_key=True, index=True)
    contact = Column(String(140), unique=True, nullable=False, index=True)
    created_at = Column(BigInteger, default=now_ms, nullable=False)


class StoreSettings(Base):
    __tablename__ = "store_settings"

    id = Column(Integer, primary_key=True, default=1)
    brand_name = Column(String(80), default="سوپرمارکت ولیعصر", nullable=False)
    brand_sub = Column(String(80), default="VALIASR SUPERMARKET", nullable=False)
    brand_full = Column(String(120), default="سوپرمارکت ولیعصر", nullable=False)
    brand_tagline = Column(
        JSON,
        default=lambda: {
            "fa": "تازه‌ترین اقلام روزانه با ارسال فوری زیر ۴۵ دقیقه در محدوده ولیعصر",
            "en": "Fresh daily groceries delivered in under 45 minutes across Valiasr",
            "tr": "Valiasr bölgesinde 45 dakikada taze market teslimatı",
        },
        nullable=True,
    )
    order_prefix = Column(String(12), default="VL-", nullable=False)
    currency_label = Column(JSON, default=lambda: {"fa": "تومان", "en": "Toman", "tr": "Toman"}, nullable=True)
    logo_url = Column(String(500), default="/assets/brand/valiasr-logo.png", nullable=False)
    accent_primary = Column(String(16), default="#EA4C2B", nullable=False)
    accent_secondary = Column(String(16), default="#F39C12", nullable=False)
    store_open = Column(Boolean, default=True, nullable=False)
    delivery_days = Column(Integer, default=1, nullable=False)
    shipping_cost = Column(Integer, default=25000, nullable=False)
    free_shipping_threshold = Column(Integer, default=300000, nullable=False)
    instagram = Column(String(64), default="valiasrsupermarket", nullable=False)
    instagram_url = Column(String(240), default="https://instagram.com/valiasrsupermarket", nullable=False)
    email = Column(String(120), default="support@valiasrmarket.ir", nullable=False)
    stores = Column(JSON, default=list, nullable=False)
    announcement_enabled = Column(Boolean, default=True, nullable=False)
    announcement_text = Column(
        JSON,
        default=lambda: {
            "fa": "ارسال فوری زیر ۴۵ دقیقه · ارسال رایگان خریدهای بالای ۳۰۰ هزار تومان · کد تخفیف VALIASR10",
            "en": "Express delivery under 45 mins · Free shipping over 300,000 Toman · Code: VALIASR10",
            "tr": "45 dakikada hızlı teslimat · 300.000 Toman üzeri ücretsiz kargo · Kod: VALIASR10",
        },
        nullable=True,
    )
    auto_approve_reviews = Column(Boolean, default=True, nullable=False)
    enable_stories = Column(Boolean, default=True, nullable=False)
    enable_reviews = Column(Boolean, default=True, nullable=False)
    enable_coupons = Column(Boolean, default=True, nullable=False)
    enable_cod = Column(Boolean, default=True, nullable=False)
    enable_delivery_slot = Column(Boolean, default=False, nullable=False)
    free_shipping_every_n_orders = Column(Integer, default=4, nullable=False)
    schedule_enabled = Column(Boolean, default=False, nullable=False)
    open_time = Column(String(8), default="08:00", nullable=False)
    close_time = Column(String(8), default="23:30", nullable=False)


class SupportTicket(Base):
    __tablename__ = "support_tickets"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(24), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    customer_name = Column(String(120), default="", nullable=False)
    customer_phone = Column(String(32), default="", nullable=False)
    subject = Column(String(180), nullable=False)
    category = Column(String(32), default="order", nullable=False, index=True)
    order_code = Column(String(32), default="", nullable=False)
    priority = Column(String(16), default="normal", nullable=False)
    status = Column(String(24), default="open", nullable=False, index=True)
    created_at = Column(BigInteger, default=now_ms, nullable=False, index=True)
    updated_at = Column(BigInteger, default=now_ms, nullable=False, index=True)


class TicketMessage(Base):
    __tablename__ = "ticket_messages"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("support_tickets.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    sender_role = Column(String(24), default="customer", nullable=False)
    sender_name = Column(String(120), default="", nullable=False)
    body = Column(Text, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False, index=True)


class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id = Column(Integer, primary_key=True, index=True)
    session_key = Column(String(80), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    visitor_name = Column(String(120), default="", nullable=False)
    visitor_phone = Column(String(32), default="", nullable=False)
    status = Column(String(24), default="open", nullable=False, index=True)
    unread_admin = Column(Integer, default=0, nullable=False)
    unread_user = Column(Integer, default=0, nullable=False)
    last_message = Column(Text, default="", nullable=False)
    last_message_at = Column(BigInteger, default=now_ms, nullable=False, index=True)
    created_at = Column(BigInteger, default=now_ms, nullable=False)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_role = Column(String(24), default="customer", nullable=False)
    sender_name = Column(String(120), default="", nullable=False)
    body = Column(Text, nullable=False)
    created_at = Column(BigInteger, default=now_ms, nullable=False, index=True)
