import json
from pathlib import Path
from sqlalchemy.orm import Session

from ..core.config import ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PHONE
from ..core.security import hash_password
from ..models.entities import Banner, Category, Collection, Coupon, Product, Review, StoreSettings, Story, User

SEED_JSON = Path(__file__).resolve().parent / "seed_products.json"

DEFAULT_CATEGORIES = [
    {"id": "dairy", "name": {"fa": "لبنیات و پنیر", "en": "Dairy & Cheese", "tr": "Süt Ürünleri"}, "img": "/assets/img/sm-milk-kalleh-480.webp", "sort_order": 0},
    {"id": "produce", "name": {"fa": "میوه و سبزیجات", "en": "Fresh Produce", "tr": "Meyve & Sebze"}, "img": "/assets/img/sm-apple-red-480.webp", "sort_order": 1},
    {"id": "bakery", "name": {"fa": "نان و صبحانه", "en": "Bakery & Breakfast", "tr": "Fırın & Kahvaltı"}, "img": "/assets/img/sm-toast-grain-480.webp", "sort_order": 2},
    {"id": "protein", "name": {"fa": "پروتئینی و تخم‌مرغ", "en": "Protein & Eggs", "tr": "Et & Yumurta"}, "img": "/assets/img/sm-eggs-20-480.webp", "sort_order": 3},
    {"id": "pantry", "name": {"fa": "خواربار و روغن", "en": "Pantry & Oil", "tr": "Temel Gıda"}, "img": "/assets/img/sm-oil-sunflower-480.webp", "sort_order": 4},
    {"id": "drinks", "name": {"fa": "نوشیدنی و چای", "en": "Drinks & Tea", "tr": "İçecekler"}, "img": "/assets/img/sm-orange-juice-480.webp", "sort_order": 5},
    {"id": "snacks", "name": {"fa": "تنقلات و آجیل", "en": "Snacks & Nuts", "tr": "Atıştırmalık"}, "img": "/assets/img/sm-pistachio-480.webp", "sort_order": 6},
    {"id": "homecare", "name": {"fa": "شوینده و بهداشتی", "en": "Home Care", "tr": "Temizlik"}, "img": "/assets/img/sm-dish-liquid-480.webp", "sort_order": 7},
]

DEFAULT_COLLECTIONS = [
    {
        "id": "amazing",
        "name": "شگفت‌انگیزهای امروز",
        "season": {"fa": "تخفیف ویژه روزانه", "en": "Daily Amazing Deals", "tr": "Günün Fırsatları"},
        "accent": "#1D9A56",
        "accent2": "#F39C12",
        "img": "/assets/img/col-amazing",
        "lede": {"fa": "پرتخفیف‌ترین اقلام روزانه با ارسال فوری.", "en": "Top daily grocery discounts with express delivery.", "tr": "Hızlı teslimatlı günlük indirimler."},
        "body": {"fa": "هر روز صبح تخفیف‌های تازه روی لبنیات، میوه، روغن و کالاهای اساسی خانواده.", "en": "Fresh daily savings on dairy, produce, pantry and household essentials.", "tr": "Süt ürünleri, meyve ve temel gıdada her gün yeni fırsatlar."},
        "sort_order": 0,
    },
    {
        "id": "fresh-daily",
        "name": "تازه‌های امروز",
        "season": {"fa": "تأمین روزانه", "en": "Fresh Daily", "tr": "Günlük Taze"},
        "accent": "#173256",
        "accent2": "#1D9A56",
        "img": "/assets/img/col-fresh",
        "lede": {"fa": "میوه دست‌چین، نان گرم، لبنیات و پروتئین روز.", "en": "Hand-picked fruit, warm bakery, dairy and fresh cuts.", "tr": "Taze meyve, ekmek ve süt ürünleri."},
        "body": {"fa": "همه‌ی اقلام تازه با کنترل تاریخ و زنجیره سرد تا درب منزل شما ارسال می‌شوند.", "en": "Cold-chain controlled daily essentials delivered straight to your door.", "tr": "Soğuk zincirle kapınıza kadar teslim."},
        "sort_order": 1,
    },
    {
        "id": "family-pantry",
        "name": "سبد اقتصادی خانواده",
        "season": {"fa": "خرید ماهانه", "en": "Family Pantry", "tr": "Aile Paketi"},
        "accent": "#D97706",
        "accent2": "#173256",
        "img": "/assets/img/col-pantry",
        "lede": {"fa": "برنج، روغن، چای، شوینده و اقلام پرمصرف خانه.", "en": "Rice, oil, tea, detergents and monthly staples.", "tr": "Pirinç, yağ, çay ve temizlik ürünleri."},
        "body": {"fa": "خرید یکجا با ارسال رایگان برای سفارش‌های بالای ۳۰۰ هزار تومان.", "en": "Stock up with free delivery over 300,000 Toman.", "tr": "300.000 Toman üzeri ücretsiz teslimat."},
        "sort_order": 2,
    },
]


DEFAULT_BANNERS = [
    # Hero Slider (full-width pure images)
    {"slot": "hero", "title": "ارسال اکسپرس سوپرمارکت ولیعصر", "img": "/assets/img/hero-express-1600.webp", "href": "/shop", "sort_order": 0},
    {"slot": "hero", "title": "شگفت‌انگیزهای امروز ولیعصر", "img": "/assets/img/hero-amazing-1600.webp", "href": "/shop?amazing=true", "sort_order": 1},
    {"slot": "hero", "title": "سبد اقتصادی خانواده", "img": "/assets/img/hero-pantry-1600.webp", "href": "/shop?c=pantry", "sort_order": 2},
    # Promo Row 1 (4-column tiles)
    {"slot": "promo_top", "title": "لبنیات و پنیر تازه", "img": "/assets/img/promo-dairy.webp", "href": "/shop?c=dairy", "sort_order": 0},
    {"slot": "promo_top", "title": "میوه و سبزیجات دست‌چین", "img": "/assets/img/promo-produce.webp", "href": "/shop?c=produce", "sort_order": 1},
    {"slot": "promo_top", "title": "خواربار و روغن", "img": "/assets/img/promo-pantry.webp", "href": "/shop?c=pantry", "sort_order": 2},
    {"slot": "promo_top", "title": "شوینده و بهداشتی", "img": "/assets/img/promo-home.webp", "href": "/shop?c=homecare", "sort_order": 3},
    # Promo Row 2 (4-column tiles)
    {"slot": "promo_bottom", "title": "پروتئینی و تخم‌مرغ", "img": "/assets/img/promo-protein.webp", "href": "/shop?c=protein", "sort_order": 0},
    {"slot": "promo_bottom", "title": "نان و صبحانه", "img": "/assets/img/promo-bakery.webp", "href": "/shop?c=bakery", "sort_order": 1},
    {"slot": "promo_bottom", "title": "نوشیدنی، چای و قهوه", "img": "/assets/img/promo-drinks.webp", "href": "/shop?c=drinks", "sort_order": 2},
    {"slot": "promo_bottom", "title": "تنقلات و آجیل تازه", "img": "/assets/img/promo-snacks.webp", "href": "/shop?c=snacks", "sort_order": 3},
]

DEFAULT_STORIES = [
    {"id": "st-amazing", "col": "amazing", "img": "/assets/img/st-amazing",
     "title": {"fa": "شگفت‌انگیزهای امروز", "en": "Today's Amazing Deals", "tr": "Günün Fırsatları"},
     "caption": {"fa": "تا ۲۰٪ تخفیف روی پرفروش‌های سوپرمارکت ولیعصر", "en": "Up to 20% off daily bestsellers", "tr": "%20'ye varan indirim"},
     "items": ["milk-kalleh-1l", "cheese-feta-400", "eggs-20pack", "oil-sunflower-1800"]},
    {"id": "st-morning", "col": "fresh-daily", "img": "/assets/img/st-morning",
     "title": {"fa": "صبحانه تازه و سالم", "en": "Fresh Morning Table", "tr": "Taze Kahvaltı"},
     "caption": {"fa": "شیر، پنیر، نان تست هفت‌غله و عسل طبیعی سبلان", "en": "Milk, feta, 7-grain toast & natural honey", "tr": "Süt, peynir, tost ekmeği ve bal"},
     "items": ["milk-kalleh-1l", "cheese-feta-400", "toast-7grain-350", "honey-sabalan-500"]},
    {"id": "st-fruits", "col": "fresh-daily", "img": "/assets/img/st-fruits",
     "title": {"fa": "میوه دست‌چین امروز", "en": "Farm-Direct Produce", "tr": "Taze Meyve"},
     "caption": {"fa": "سیب دماوند، موز ممتاز، گوجه بوته‌ای و آووکادو", "en": "Hand-picked fruits & veggies delivered fresh", "tr": "Seçme meyve ve sebzeler"},
     "items": ["apple-red-1kg", "banana-fresh-1kg", "tomato-vine-1kg", "avocado-hass-500"]},
    {"id": "st-pantry", "col": "family-pantry", "img": "/assets/img/st-pantry",
     "title": {"fa": "اقلام اساسی آشپزخانه", "en": "Kitchen Staples", "tr": "Mutfak Temelleri"},
     "caption": {"fa": "برنج هاشمی، روغن طبیعت، رب روژین و اسپاگتی", "en": "Rice, oil, tomato paste & pasta", "tr": "Pirinç, yağ ve salça"},
     "items": ["rice-hashemi-5kg", "oil-sunflower-1800", "tomato-paste-800", "pasta-spaghetti-700"]},
    {"id": "st-clean", "col": "family-pantry", "img": "/assets/img/st-clean",
     "title": {"fa": "شوینده و پاکیزگی خانه", "en": "Home Care Deals", "tr": "Ev Temizliği"},
     "caption": {"fa": "پریل، پرسیل و دستمال کاغذی با قیمت اقتصادی", "en": "Top detergents at everyday prices", "tr": "Ekonomik temizlik ürünleri"},
     "items": ["dish-liquid-1l", "laundry-gel-2500", "tissue-200-box"]},
]

DEFAULT_STORES = [
    {
        "id": "valiasr-main",
        "city": {"fa": "تهران", "en": "Tehran", "tr": "Tahran"},
        "name": {"fa": "شعبه مرکزی ولیعصر", "en": "Valiasr Flagship Market", "tr": "Valiasr Merkez Şube"},
        "address": {
            "fa": "تهران، خیابان ولیعصر، بالاتر از پارک ساعی، نبش کوچه مهتاب، پلاک ۲۴۱۰",
            "en": "No. 2410, Mahtab St., Valiasr Ave., Tehran",
            "tr": "Valiasr Caddesi, Mahtab Sokak No:2410, Tahran",
        },
        "phone": "021-88774420",
        "tel": "+982188774420",
        "hours": ["08:00", "23:30"],
        "postal": "1511943811",
    },
    {
        "id": "valiasr-tabriz",
        "city": {"fa": "تبریز", "en": "Tabriz", "tr": "Tebriz"},
        "name": {"fa": "هایپر ولیعصر تبریز", "en": "Tabriz Valiasr Hyper", "tr": "Tebriz Valiasr Şube"},
        "address": {
            "fa": "تبریز، شهرک ولیعصر، فلکه بزرگ، ابتدای خیابان شهریار، سوپرمارکت ولیعصر",
            "en": "Valiasr Main Square, Shahriar St., Tabriz",
            "tr": "Valiasr Meydanı, Shahriar Cad., Tebriz",
        },
        "phone": "041-33294180",
        "tel": "+984133294180",
        "hours": ["08:30", "23:30"],
        "postal": "5157933511",
    },
]


def seed_all(db: Session, force_products: bool = False, force_stories: bool = False, force_banners: bool = False) -> None:
    if db.query(User).filter(User.role == "admin").count() == 0:
        db.add(
            User(
                phone=ADMIN_PHONE,
                email=ADMIN_EMAIL,
                password_hash=hash_password(ADMIN_PASSWORD),
                role="admin",
                name="مدیریت سوپرمارکت ولیعصر",
            )
        )

    if db.query(StoreSettings).filter(StoreSettings.id == 1).first() is None:
        db.add(
            StoreSettings(
                id=1,
                brand_name="سوپرمارکت ولیعصر",
                brand_sub="VALIASR SUPERMARKET",
                brand_full="سوپرمارکت ولیعصر",
                order_prefix="VL-",
                logo_url="/assets/brand/valiasr-logo.png",
                accent_primary="#EA4C2B",
                accent_secondary="#F59E0B",
                store_open=True,
                delivery_days=1,
                shipping_cost=25000,
                free_shipping_threshold=300000,
                enable_cod=True,
                enable_delivery_slot=False,
                free_shipping_every_n_orders=4,
                schedule_enabled=False,
                open_time="08:00",
                close_time="23:30",
                stores=DEFAULT_STORES,
            )
        )

    if db.query(Category).count() == 0:
        for c in DEFAULT_CATEGORIES:
            db.add(Category(**c))
    else:
        default_img_map = {c["id"]: c["img"] for c in DEFAULT_CATEGORIES}
        for existing_cat in db.query(Category).all():
            if not existing_cat.img and existing_cat.id in default_img_map:
                existing_cat.img = default_img_map[existing_cat.id]

    if db.query(Collection).count() == 0:
        for col in DEFAULT_COLLECTIONS:
            db.add(Collection(**col))

    if force_products:
        db.query(Product).delete()
        db.flush()

    if db.query(Product).count() == 0 and SEED_JSON.exists():
        raw = json.loads(SEED_JSON.read_text(encoding="utf-8"))
        for idx, p in enumerate(raw):
            db.add(
                Product(
                    id=p["id"],
                    name=p.get("name", {}),
                    cat=p.get("cat", "dairy"),
                    col=p.get("col", "fresh-daily"),
                    brand=p.get("brand", ""),
                    unit=p.get("unit", "۱ عدد"),
                    price=int(p.get("price", 0)),
                    compare_price=int(p.get("compare_price", 0)),
                    stock_qty=int(p.get("stock_qty", 50)),
                    is_amazing=bool(p.get("is_amazing", False)),
                    images=p.get("images", []),
                    sizes=p.get("sizes", ["OS"]),
                    soldout=p.get("soldout", []),
                    fit="true",
                    badge=p.get("badge", ""),
                    colours=p.get("colours", []),
                    note=p.get("note", {}),
                    detail=p.get("detail", {}),
                    fabric=p.get("fabric", {}),
                    care=p.get("care", {}),
                    visible=bool(p.get("visible", True)),
                    sort_order=int(p.get("sort", idx)),
                )
            )

    if force_stories:
        db.query(Story).delete()
        db.flush()

    if db.query(Story).count() == 0:
        for idx, st in enumerate(DEFAULT_STORIES):
            db.add(
                Story(
                    id=st["id"],
                    col=st["col"],
                    img=st["img"],
                    title=st["title"],
                    caption=st["caption"],
                    items=st["items"],
                    visible=True,
                    sort_order=idx,
                )
            )

    if db.query(Coupon).count() == 0:
        db.add(
            Coupon(
                code="VALIASR10",
                kind="percent",
                value=10,
                min_order=100000,
                max_discount=100000,
                usage_limit=0,
                used_count=0,
                active=True,
            )
        )
        db.add(
            Coupon(
                code="FREE50",
                kind="fixed",
                value=50000,
                min_order=400000,
                max_discount=50000,
                usage_limit=0,
                used_count=0,
                active=True,
            )
        )

    if db.query(Review).count() == 0:
        p1 = db.query(Product).filter(Product.id == "milk-kalleh-1l").first()
        p2 = db.query(Product).filter(Product.id == "apple-red-1kg").first()
        if p1:
            db.add(
                Review(
                    product_id=p1.id,
                    author_name="مریم رضایی",
                    rating=5,
                    title="تاریخ روز و ارسال کاملاً خنک",
                    body="کمتر از ۳۵ دقیقه رسید، تاریخ تولید همین امروز بود و پیک کارت‌خوان سیار همراه داشت.",
                    verified_purchase=True,
                    approved=True,
                    admin_reply="خوشحالیم از رضایت شما! نوش جان.",
                )
            )
        if p2:
            db.add(
                Review(
                    product_id=p2.id,
                    author_name="امیر حسینی",
                    rating=5,
                    title="سیب‌ها فوق‌العاده تازه و ترد بودن",
                    body="واقعاً دست‌چین بودن، حتی یه دونه لک‌دار هم توش نبود.",
                    verified_purchase=True,
                    approved=True,
                )
            )

    if force_banners:
        db.query(Banner).delete()
        db.flush()

    if db.query(Banner).count() == 0:
        for b in DEFAULT_BANNERS:
            db.add(Banner(**b, visible=True))

    db.commit()
