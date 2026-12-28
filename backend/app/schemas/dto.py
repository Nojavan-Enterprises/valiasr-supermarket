from typing import Any, Literal
from pydantic import BaseModel, Field


class TriText(BaseModel):
    fa: str = ""
    en: str = ""
    tr: str = ""


class ColourDTO(BaseModel):
    hex: str
    fa: str = ""
    en: str = ""
    tr: str = ""


class FitDTO(BaseModel):
    bust: str = ""
    waist: str = ""
    hip: str = ""
    height: str = ""


class AddressDTO(BaseModel):
    line: str = ""
    city: str = ""
    postal: str = ""
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)


class BagLineDTO(BaseModel):
    id: str
    size: str = "OS"
    colour: str = "#1D9A56"
    qty: int = Field(ge=1, le=99)


# ---------------- AUTH ----------------
class RegisterOtpRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=32)
    email: str | None = Field(default=None, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=32)
    email: str | None = Field(default=None, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    otp_code: str = Field(default="", max_length=16)


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=120)


class ResetPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=120)
    code: str = Field(min_length=4, max_length=12)
    new_password: str = Field(min_length=6, max_length=128)


class ProfilePatchRequest(BaseModel):
    name: str | None = None
    email: str | None = None
    fit: FitDTO | None = None
    address: AddressDTO | None = None
    wishlist: list[str] | None = None
    bag: list[BagLineDTO] | None = None


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6, max_length=128)


# ---------------- CATALOG ----------------
class CategoryUpsert(BaseModel):
    id: str | None = None
    name: TriText
    img: str = ""
    sortOrder: int = 0


class CollectionUpsert(BaseModel):
    id: str | None = None
    name: str = Field(min_length=1, max_length=120)
    season: TriText = Field(default_factory=TriText)
    accent: str = "#1D9A56"
    accent2: str = "#F39C12"
    img: str = "col-amazing"
    lede: TriText = Field(default_factory=TriText)
    body: TriText = Field(default_factory=TriText)
    sortOrder: int = 0


class ProductUpsert(BaseModel):
    id: str | None = None
    name: TriText
    cat: str
    col: str = "fresh-daily"
    brand: str = ""
    unit: str = "۱ عدد"
    price: int = Field(ge=0)
    comparePrice: int = Field(default=0, ge=0)
    discountPercent: int = Field(default=0, ge=0, le=95)
    stockQty: int = Field(default=50, ge=0)
    isAmazing: bool = False
    images: list[str] = Field(default_factory=list)
    sizes: list[str] = Field(default_factory=lambda: ["OS"])
    soldout: list[str] = Field(default_factory=list)
    fit: Literal["true", "small", "relaxed"] = "true"
    badge: Literal["", "new", "campaign", "bestseller", "restock", "last"] = ""
    colours: list[ColourDTO] = Field(default_factory=list)
    note: TriText = Field(default_factory=TriText)
    detail: TriText = Field(default_factory=TriText)
    fabric: TriText = Field(default_factory=TriText)
    care: TriText = Field(default_factory=TriText)
    visible: bool = True
    sortOrder: int = 0



class BannerUpsert(BaseModel):
    id: int | None = None
    slot: Literal["hero", "promo_top", "promo_bottom"] = "hero"
    title: str = Field(default="", max_length=160)
    img: str = Field(min_length=1, max_length=500)
    href: str = Field(default="/shop", max_length=300)
    visible: bool = True
    sortOrder: int = 0


class StoryUpsert(BaseModel):
    id: str | None = None
    col: str = "amazing"
    img: str
    title: TriText
    caption: TriText = Field(default_factory=TriText)
    items: list[str] = Field(default_factory=list)
    visible: bool = True
    sortOrder: int = 0


# ---------------- REVIEWS ----------------
class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str = Field(default="", max_length=160)
    body: str = Field(min_length=2, max_length=1200)


class AdminReviewPatch(BaseModel):
    approved: bool | None = None
    admin_reply: str | None = Field(default=None, max_length=1000)


# ---------------- COUPONS ----------------
class CouponUpsert(BaseModel):
    id: int | None = None
    code: str = Field(min_length=2, max_length=40)
    kind: Literal["percent", "fixed"] = "percent"
    value: int = Field(ge=1)
    min_order: int = Field(default=0, ge=0)
    max_discount: int = Field(default=0, ge=0)
    usage_limit: int = Field(default=0, ge=0)
    expires_at: int | None = None
    active: bool = True


class CouponValidateIn(BaseModel):
    code: str = Field(min_length=1, max_length=40)
    subtotal: int = Field(ge=0)


# ---------------- ORDERS & PAYMENTS ----------------
class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=120)
    customer_phone: str = Field(min_length=7, max_length=32)
    customer_email: str = ""
    address: AddressDTO
    delivery_slot: str = ""
    note: str = ""
    coupon_code: str = ""
    payment_method: Literal["online", "cod"] = "cod"
    items: list[BagLineDTO]


class OrderStatusPatch(BaseModel):
    status: Literal["new", "confirmed", "shipped", "delivered", "cancelled"]
    payment_status: Literal["unpaid", "pending", "cod_pending", "paid", "failed"] | None = None
    admin_note: str | None = None


class ZarinpalInitiateIn(OrderCreate):
    callback_base_url: str | None = None


class ZarinpalRequestIn(BaseModel):
    order_code: str = Field(min_length=3, max_length=24)
    callback_base_url: str | None = None


class ZarinpalVerifyIn(BaseModel):
    session: str | None = Field(default=None, max_length=64)
    order_code: str | None = Field(default=None, max_length=24)
    authority: str = Field(min_length=3, max_length=120)
    status: str = Field(default="OK", max_length=20)


# ---------------- TRAFFIC, NEWSLETTER & SETTINGS ----------------
class HitCreate(BaseModel):
    k: str = Field(min_length=1, max_length=80)
    d: str = Field(default="", max_length=120)


class NewsletterIn(BaseModel):
    contact: str = Field(min_length=4, max_length=140)


class SettingsPatch(BaseModel):
    brand_name: str = "سوپرمارکت ولیعصر"
    brand_sub: str = "VALIASR SUPERMARKET"
    brand_full: str = "سوپرمارکت ولیعصر"
    brand_tagline: TriText = Field(default_factory=TriText)
    order_prefix: str = "VL-"
    currency_label: TriText = Field(default_factory=lambda: TriText(fa="تومان", en="Toman", tr="Toman"))
    logo_url: str = "/assets/brand/valiasr-logo.png"
    accent_primary: str = "#EA4C2B"
    accent_secondary: str = "#F39C12"
    store_open: bool = True
    delivery_days: int = Field(default=1, ge=1, le=30)
    shipping_cost: int = Field(default=25000, ge=0)
    free_shipping_threshold: int = Field(default=300000, ge=0)
    instagram: str = "valiasrsupermarket"
    instagram_url: str = "https://instagram.com/valiasrsupermarket"
    email: str = "support@valiasrmarket.ir"
    stores: list[dict[str, Any]] = Field(default_factory=list)
    announcement_enabled: bool = True
    announcement_text: TriText = Field(default_factory=TriText)
    auto_approve_reviews: bool = True
    enable_stories: bool = True
    enable_reviews: bool = True
    enable_coupons: bool = True
    enable_cod: bool = True
    enable_delivery_slot: bool = False
    free_shipping_every_n_orders: int = Field(default=4, ge=0, le=100)
    schedule_enabled: bool = False
    open_time: str = Field(default="08:00", max_length=8)
    close_time: str = Field(default="23:30", max_length=8)


class AdminUserPatch(BaseModel):
    role: Literal["customer", "admin"] | None = None
    is_active: bool | None = None
    name: str | None = None


# ---------------- SUPPORT TICKETS ----------------
class TicketCreate(BaseModel):
    subject: str = Field(min_length=3, max_length=180)
    category: Literal["order", "sizing", "payment", "return", "other"] = "order"
    order_code: str = Field(default="", max_length=32)
    priority: Literal["low", "normal", "high"] = "normal"
    message: str = Field(min_length=2, max_length=3000)


class TicketReplyIn(BaseModel):
    body: str = Field(min_length=1, max_length=3000)


class AdminTicketPatch(BaseModel):
    status: Literal["open", "answered", "pending", "closed"] | None = None
    priority: Literal["low", "normal", "high"] | None = None


# ---------------- LIVE SUPPORT CHAT ----------------
class ChatSessionPatch(BaseModel):
    status: Literal["open", "closed"] | None = None
    visitor_name: str | None = None
    visitor_phone: str | None = None


class ChatMessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=2000)
