"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  createCodOrderApi,
  fetchShippingStatusApi,
  validateCouponApi,
  zarinpalInitiateApi,
  type CouponValidateResp,
} from "@/lib/api";
import { fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { imgUrl, type PaymentMethod, type ShippingStatusDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { JalaliDeliveryPicker } from "@/components/JalaliDeliveryPicker";
import { MapPicker } from "@/components/MapPicker";

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "idem-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}

export default function BagPage() {
  const router = useRouter();
  const {
    lang,
    settings,
    user,
    bag,
    address,
    getProduct,
    setBagQty,
    clearBag,
    setUserDirect,
    recordOrder,
    refreshOrders,
    toast,
  } = useTiffany();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("تهران");
  const [line, setLine] = useState("");
  const [postal, setPostal] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [note, setNote] = useState("");
  const [deliverySlot, setDeliverySlot] = useState("");
  const [loyalty, setLoyalty] = useState<ShippingStatusDTO | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("online");

  const [couponIn, setCouponIn] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidateResp | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (user) {
      setName((v) => v || user.name || "");
      setPhone((v) => v || user.phone || "");
      setEmail((v) => v || user.email || "");
    }
    setCity((v) => v || address.city || "تهران");
    setLine((v) => v || address.line || "");
    setPostal((v) => v || address.postal || "");
    if (typeof address.lat === "number" && lat === null) setLat(address.lat);
    if (typeof address.lng === "number" && lng === null) setLng(address.lng);
  }, [user, address]);

  useEffect(() => {
    const cleanPhone = phone.trim();
    if (!user && cleanPhone.length < 7 && !(settings.free_shipping_every_n_orders > 0)) return;
    const t = window.setTimeout(() => {
      fetchShippingStatusApi(cleanPhone)
        .then(setLoyalty)
        .catch(() => {});
    }, 300);
    return () => window.clearTimeout(t);
  }, [user, phone, settings.free_shipping_every_n_orders]);

  const subtotal = bag.reduce((sum, l) => {
    const p = getProduct(l.id);
    return sum + (p ? p.price * l.qty : 0);
  }, 0);

  const compareSubtotal = bag.reduce((sum, l) => {
    const p = getProduct(l.id);
    const base = p ? Math.max(p.price, p.comparePrice || 0) : 0;
    return sum + base * l.qty;
  }, 0);
  const itemSavings = Math.max(0, compareSubtotal - subtotal);

  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeThreshold = settings.free_shipping_threshold || 0;
  const loyaltyFree = Boolean(loyalty?.free_shipping_eligible);
  const thresholdFree = freeThreshold > 0 && afterDiscount >= freeThreshold;
  const shipping =
    subtotal <= 0
      ? 0
      : loyaltyFree || thresholdFree
        ? 0
        : settings.shipping_cost;
  const storeIsOpenNow = settings.is_open_now !== undefined ? settings.is_open_now : settings.store_open;
  const canPreorderClosed =
    !storeIsOpenNow &&
    settings.closed_reason === "outside_hours" &&
    settings.enable_delivery_slot &&
    Boolean(deliverySlot && !deliverySlot.includes("فوری"));
  const canCheckoutNow = storeIsOpenNow || canPreorderClosed;
  const finalTotal = afterDiscount + shipping;
  const totalQty = bag.reduce((n, l) => n + l.qty, 0);
  const remainingForFree = Math.max(0, freeThreshold - afterDiscount);
  const freeProgress = freeThreshold > 0 ? Math.min(100, Math.round((afterDiscount / freeThreshold) * 100)) : 100;

  // Stable Idempotency-Key tied to the current checkout state (cart + payment method + coupon + delivery slot + address).
  // Re-submitting / double-clicking / retrying on flaky mobile network sends the EXACT same Idempotency-Key!
  const checkoutFingerprint = useMemo(
    () =>
      JSON.stringify({
        bag,
        paymentMethod,
        coupon: appliedCoupon?.code || "",
        deliverySlot,
        phone: phone.trim(),
        city: city.trim(),
        line: line.trim(),
        lat,
        lng,
      }),
    [bag, paymentMethod, appliedCoupon, deliverySlot, phone, city, line, lat, lng]
  );

  const idempotencyKey = useMemo(() => {
    if (typeof window === "undefined") return "ssr-idem";
    try {
      const storageKey = "valiasr.idem.checkout";
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { fp: string; key: string };
        if (parsed.fp === checkoutFingerprint && parsed.key) return parsed.key;
      }
      const fresh = makeUuid();
      sessionStorage.setItem(storageKey, JSON.stringify({ fp: checkoutFingerprint, key: fresh }));
      return fresh;
    } catch {
      return makeUuid();
    }
  }, [checkoutFingerprint]);

  if (!bag.length) {
    return (
      <div className="dk-container" style={{ paddingBlock: "40px 64px" }}>
        <div className="ord-empty" style={{ maxWidth: 520, margin: "0 auto" }}>
          <div className="ord-empty-ico">
            <Icon name="bag" size={30} />
          </div>
          <h3>{pickText(lang, "سبد خرید شما خالی است", "Your cart is empty", "Sepetin boş")}</h3>
          <p className="lede" style={{ maxWidth: 360 }}>
            {pickText(
              lang,
              "برای مشاهده کالاهای تازه و تخفیف‌های شگفت‌انگیز ولیعصر به فروشگاه برو.",
              "Browse today's fresh groceries and amazing offers.",
              "Taze ürünler ve günün fırsatları için mağazaya göz at."
            )}
          </p>
          <div style={{ height: 18 }} />
          <Link className="btn btn-val-primary" href="/shop">
            {pickText(lang, "مشاهده کالاهای سوپرمارکت", "Browse Supermarket", "Alışverişe başla")}
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErr("");

    if (!name.trim() || phone.trim().length < 7 || !city.trim() || !line.trim()) {
      setErr(
        pickText(
          lang,
          "نام و نام خانوادگی، شماره موبایل، شهر و آدرس دقیق الزامی است.",
          "Name, phone, city and full address are required.",
          "Ad, telefon, şehir ve adres zorunlu."
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      if (paymentMethod === "cod") {
        const res = await createCodOrderApi(
          {
            customer_name: name.trim(),
            customer_phone: phone.trim(),
            customer_email: email.trim(),
            address: { city: city.trim(), line: line.trim(), postal: postal.trim(), lat, lng },
            delivery_slot: settings.enable_delivery_slot ? deliverySlot : "",
            note: note.trim(),
            coupon_code: appliedCoupon?.code || "",
            payment_method: "cod",
            items: bag,
          },
          idempotencyKey
        );
        try { sessionStorage.removeItem("valiasr.idem.checkout"); } catch {}
        clearBag();
        if (res.user) setUserDirect({ ...res.user, bag: [] });
        recordOrder(res.order);
        refreshOrders();
        toast(
          pickText(
            lang,
            `سفارش ${res.order.code} (پرداخت درب منزل) با موفقیت ثبت شد`,
            `Order ${res.order.code} (COD) confirmed`,
            `Sipariş ${res.order.code} alındı`
          )
        );
        router.push("/orders");
        return;
      }

      // Online payment via ZarinPal Sandbox (Idempotent initiate)
      toast(
        pickText(
          lang,
          "در حال انتقال به درگاه امن زرین‌پال…",
          "Redirecting to ZarinPal Sandbox…",
          "ZarinPal'a yönlendiriliyor…"
        )
      );
      const pay = await zarinpalInitiateApi(
        {
          customer_name: name.trim(),
          customer_phone: phone.trim(),
          customer_email: email.trim(),
          address: { city: city.trim(), line: line.trim(), postal: postal.trim(), lat, lng },
          delivery_slot: settings.enable_delivery_slot ? deliverySlot : "",
          note: note.trim(),
          coupon_code: appliedCoupon?.code || "",
          payment_method: "online",
          items: bag,
          callback_base_url: window.location.origin,
        },
        idempotencyKey
      );
      window.location.href = pay.payment_url;
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "خطا در ثبت سفارش");
      setSubmitting(false);
    }
  };

  return (
    <div className="dk-container" style={{ paddingBlock: "22px 56px" }}>
      <header className="page-head" style={{ marginBottom: 20 }}>
        <div>
          <p className="eyebrow">{pickText(lang, "تکمیل خرید و ارسال فوری", "Checkout & Express Delivery", "Sipariş Tamamlama")}</p>
          <h1 style={{ fontSize: "clamp(24px, 4vw, 32px)", marginTop: 4 }}>
            {pickText(lang, "سبد خرید شما", "Shopping Cart", "Sepetim")}
          </h1>
        </div>
        <span className="tadm-pill">
          {fmtNum(lang, totalQty)} {pickText(lang, "کالا", "items", "ürün")}
        </span>
      </header>

      {/* Store Closed Working-Hours Banner */}
      {!storeIsOpenNow && (
        <div className="dk-closed-banner">
          <Icon name="clock" size={18} />
          <div>
            <b>
              {settings.closed_reason === "manual"
                ? pickText(lang, "ثبت سفارش موقتاً توسط مدیریت متوقف شده است", "Ordering is temporarily paused", "Sipariş geçici olarak kapalı")
                : pickText(
                    lang,
                    `فروشگاه در حال حاضر خارج از ساعت کاری (${settings.open_time} تا ${settings.close_time}) است`,
                    `Store is currently closed (Hours: ${settings.open_time} – ${settings.close_time})`,
                    `Mağaza şu an kapalı (${settings.open_time} – ${settings.close_time})`
                  )}
            </b>
            {settings.closed_reason === "outside_hours" && settings.enable_delivery_slot && (
              <span className="tiny">
                {pickText(
                  lang,
                  "می‌توانید از تقویم شمسی پایین، تاریخ و بازه ارسال روزهای آینده را رزرو کنید.",
                  "You can still schedule delivery for upcoming days on the calendar below.",
                  "Aşağıdaki takvimden ileri tarih seçebilirsiniz."
                )}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Loyalty N-Purchase Free Shipping Banner */}
      {settings.free_shipping_every_n_orders > 0 && (
        <div className={`dk-loyalty-bar${loyaltyFree ? " is-free" : ""}`}>
          <div className="dk-loyalty-top">
            <Icon name={loyaltyFree ? "check" : "tag"} size={17} />
            <span>
              {loyaltyFree
                ? pickText(
                    lang,
                    `هدیه وفاداری فعال شد! پس از ${fmtNum(lang, settings.free_shipping_every_n_orders)} خرید، ارسال این سفارش برای شما کاملاً رایگان است.`,
                    `Loyalty reward unlocked! Free shipping on this order after ${settings.free_shipping_every_n_orders} purchases.`,
                    "Sadakat hediyesi: Bu siparişte kargo ücretsiz!"
                  )
                : pickText(
                    lang,
                    `${fmtNum(lang, loyalty?.remaining_for_free ?? settings.free_shipping_every_n_orders)} خرید دیگر تا ۱ ارسال رایگان هدیه (بعد از هر ${fmtNum(lang, settings.free_shipping_every_n_orders)} خرید، سفارش بعدی ارسال رایگان دارد)`,
                    `${loyalty?.remaining_for_free ?? settings.free_shipping_every_n_orders} more orders until 1 FREE delivery reward`,
                    `Ücretsiz kargo için ${loyalty?.remaining_for_free ?? settings.free_shipping_every_n_orders} sipariş kaldı`
                  )}
            </span>
          </div>
          <div className="dk-loyalty-steps" aria-hidden="true">
            {Array.from({ length: settings.free_shipping_every_n_orders }, (_, idx) => {
              const filled = loyaltyFree || idx < (loyalty?.cycle_progress ?? 0);
              return <i key={idx} className={filled ? "is-on" : undefined} />;
            })}
            <span className={`dk-loyalty-gift${loyaltyFree ? " is-on" : ""}`}>
              {pickText(lang, "ارسال رایگان", "Free", "Ücretsiz")}
            </span>
          </div>
        </div>
      )}

      {/* Cart Amount Free Shipping Progress Bar */}
      {freeThreshold > 0 && !loyaltyFree && (
        <div className="dk-ship-progress">
          <div className="dk-ship-progress-top">
            <Icon name="truck" size={18} />
            <span>
              {remainingForFree === 0
                ? pickText(lang, "تبریک! ارسال این سفارش برای شما کاملاً رایگان شد.", "Awesome! Your delivery is completely FREE.", "Tebrikler! Kargonuz ücretsiz.")
                : pickText(
                    lang,
                    `فقط ${fmtToman(lang, remainingForFree)} دیگر تا ارسال رایگان باقی مانده!`,
                    `Add ${fmtToman(lang, remainingForFree)} more for FREE express delivery!`,
                    `Ücretsiz kargo için ${fmtToman(lang, remainingForFree)} daha ekle!`
                  )}
            </span>
          </div>
          <div className="dk-ship-bar">
            <span style={{ width: `${freeProgress}%` }} />
          </div>
        </div>
      )}

      <form className="bag-layout" onSubmit={handleSubmit}>
        {/* Left/Main Column: Items + Delivery Address + Time Slot */}
        <section className="bag-main" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {!user && (
            <div className="account-banner" style={{ marginBottom: 0 }}>
              <div>
                <b style={{ fontSize: 13.5, display: "block" }}>
                  {pickText(lang, "وارد حساب کاربریت شو", "Sign in to sync your cart", "Giriş yap")}
                </b>
                <span className="tiny">
                  {pickText(lang, "آدرس‌ها و سابقه خریدت برای سفارش‌های بعدی ذخیره می‌شه.", "Save addresses and track orders easily.", "Adreslerin ve siparişlerin kaydedilsin.")}
                </span>
              </div>
              <Link href="/auth" className="btn btn-line btn-s">
                {pickText(lang, "ورود", "Sign in", "Giriş")}
              </Link>
            </div>
          )}

          {/* Cart Items Card */}
          <div className="dk-panel">
            <div className="dk-panel-head">
              <h2>{pickText(lang, "اقلام سبد خرید", "Cart Items", "Sepetteki Ürünler")}</h2>
              <span className="tiny">{fmtNum(lang, totalQty)} {pickText(lang, "عدد", "qty", "adet")}</span>
            </div>
            <div className="bag-list">
              {bag.map((l) => {
                const p = getProduct(l.id);
                if (!p) return null;
                return (
                  <div key={`${l.id}|${l.size}|${l.colour}`} className="line">
                    <Link className="dk-bag-thumb" href={`/p/${p.id}`}>
                      <img src={imgUrl(p.images[0] || "", 480)} alt={pickTri(lang, p.name)} width={76} height={76} />
                    </Link>
                    <div>
                      <div className="line-name">{pickTri(lang, p.name)}</div>
                      <div className="line-opt">{[p.brand, p.unit].filter(Boolean).join(" · ")}</div>
                      <div className="line-foot">
                        <div className="dk-stepper">
                          <button type="button" onClick={() => setBagQty(l.id, l.size, l.colour, l.qty + 1)}>
                            <Icon name="plus" size={14} />
                          </button>
                          <b>{fmtNum(lang, l.qty)}</b>
                          <button type="button" onClick={() => setBagQty(l.id, l.size, l.colour, l.qty - 1)}>
                            <Icon name={l.qty === 1 ? "trash" : "minus"} size={14} />
                          </button>
                        </div>
                        <span className="line-price"><b>{fmtToman(lang, p.price * l.qty)}</b></span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Delivery Slot + Address Card */}
          <div className="dk-panel">
            <div className="dk-panel-head">
              <h2>{settings.enable_delivery_slot ? pickText(lang, "زمان تحویل و آدرس گیرنده", "Delivery Slot & Address", "Teslimat ve Adres") : pickText(lang, "آدرس و مشخصات گیرنده", "Delivery Address & Recipient", "Teslimat Adresi")}</h2>
            </div>

            {settings.enable_delivery_slot && (
              <div style={{ marginBottom: 18 }}>
                <p className="eyebrow" style={{ marginBottom: 10 }}>
                  {pickText(lang, "انتخاب تاریخ و بازه ارسال (تقویم شمسی)", "Delivery Date & Time (Persian Calendar)", "Teslimat Tarihi")}
                </p>
                <JalaliDeliveryPicker
                  value={deliverySlot}
                  onChange={setDeliverySlot}
                  isStoreOpenNow={storeIsOpenNow}
                />
              </div>
            )}

            <div className="field-row">
              <div className="field">
                <label>{pickText(lang, "نام و نام خانوادگی", "Full name", "Ad soyad")}</label>
                <input value={name} required placeholder={pickText(lang, "مثلاً: علی محمدی", "Your name", "Adınız")} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="field">
                <label>{pickText(lang, "شماره موبایل", "Mobile phone", "Telefon")}</label>
                <input dir="ltr" inputMode="tel" value={phone} required placeholder="0912..." onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label>{pickText(lang, "شهر", "City", "Şehir")}</label>
                <input value={city} required onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="field">
                <label>{pickText(lang, "کد پستی / پلاک و واحد", "Unit / Postcode", "Bina / Posta kodu")}</label>
                <input dir="ltr" value={postal} placeholder="پلاک ۱۲ واحد ۴" onChange={(e) => setPostal(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label>{pickText(lang, "آدرس دقیق تحویل", "Full delivery address", "Açık adres")}</label>
              <textarea
                rows={2}
                value={line}
                required
                placeholder={pickText(lang, "خیابان ولیعصر، کوچه مهتاب، پلاک…", "Street, building, floor…", "Adres…")}
                onChange={(e) => setLine(e.target.value)}
              />
            </div>

            {/* Optional OpenStreetMap Location Picker for Courier Navigation */}
            <div className="map-toggle-wrap">
              <button
                type="button"
                className={`map-toggle-btn${showMap || (lat !== null && lng !== null) ? " is-active" : ""}`}
                onClick={() => setShowMap((v) => !v)}
              >
                <Icon name="pin" size={16} />
                <span>
                  {lat !== null && lng !== null
                    ? pickText(lang, `موقعیت روی نقشه ثبت شد (${lat.toFixed(4)}, ${lng.toFixed(4)})`, `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`, "Konum seçildi")
                    : pickText(lang, "انتخاب موقعیت روی نقشه برای مسیریابی دقیق پیک (اختیاری)", "Pin delivery location on map (optional)", "Haritada konum seç (isteğe bağlı)")}
                </span>
                <Icon name="chevD" size={15} cls={showMap ? "ico-rot" : ""} />
              </button>

              {showMap && (
                <div style={{ marginTop: 12 }}>
                  <MapPicker
                    lat={lat}
                    lng={lng}
                    onChange={({ lat: nLat, lng: nLng }) => {
                      setLat(nLat);
                      setLng(nLng);
                    }}
                    onAddressSuggest={({ line: sLine, city: sCity }) => {
                      if (sLine) setLine(sLine);
                      if (sCity) setCity(sCity);
                      toast(pickText(lang, "آدرس از نقشه جایگذاری شد", "Address filled from map", "Adres dolduruldu"));
                    }}
                  />
                </div>
              )}
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label>{pickText(lang, "توضیحات برای پیک (اختیاری)", "Courier note (optional)", "Kurye notu")}</label>
              <input value={note} placeholder={pickText(lang, "مثلاً: زنگ واحد ۲ بزنید / کارت‌خوان همراه داشته باشید", "e.g. Ring bell #2", "Not…")} onChange={(e) => setNote(e.target.value)} />
            </div>
          </div>
        </section>

        {/* Right/Sticky Column: Payment Method + Idempotency Shield + Coupon + Summary */}
        <aside className="bag-aside">
          <div className="bag-summary-card">
            <p className="eyebrow" style={{ marginBottom: 12 }}>
              {pickText(lang, "روش پرداخت", "Payment Method", "Ödeme Yöntemi")}
            </p>

            <div className="dk-pay-methods" role="radiogroup">
              <button
                type="button"
                className={`dk-pay-opt${paymentMethod === "online" ? " on" : ""}`}
                aria-checked={paymentMethod === "online"}
                onClick={() => setPaymentMethod("online")}
              >
                <span className="dk-pay-radio"><i /></span>
                <div className="dk-pay-text">
                  <b>{pickText(lang, "پرداخت آنلاین (درگاه زرین‌پال)", "Online Payment (ZarinPal)", "Online Ödeme (ZarinPal)")}</b>
                  <span className="tiny">{pickText(lang, "پرداخت امن اینترنتی با کلیه کارت‌های شتاب", "Instant checkout via ZarinPal Sandbox", "Güvenli kart ödemesi")}</span>
                  <span className="dk-idem-tag">
                    <Icon name="lock" size={11} />
                    <span>تراکنش یکتا (Idempotent Safe)</span>
                  </span>
                </div>
                <Icon name="card" size={20} />
              </button>

              {settings.enable_cod !== false && (
                <button
                  type="button"
                  className={`dk-pay-opt${paymentMethod === "cod" ? " on" : ""}`}
                  aria-checked={paymentMethod === "cod"}
                  onClick={() => setPaymentMethod("cod")}
                >
                  <span className="dk-pay-radio"><i /></span>
                  <div className="dk-pay-text">
                    <b>{pickText(lang, "پرداخت درب منزل (کارت‌خوان سیار / نقدی)", "Pay at Door (Card POS / Cash)", "Kapıda Ödeme (POS / Nakit)")}</b>
                    <span className="tiny">{pickText(lang, "تسویه هنگام تحویل سفارش با کارت‌خوان پیک", "Pay courier upon delivery", "Teslimatta öde")}</span>
                  </div>
                  <Icon name="truck" size={20} />
                </button>
              )}
            </div>

            {/* Idempotency visual assurance */}
            <div className="dk-idem-box">
              <Icon name="lock" size={16} />
              <div>
                <b>{pickText(lang, "محافظت با کلید یکتایی (Idempotency-Key)", "Idempotency-Key Protected", "Tekil İşlem Koruması")}</b>
                <span className="tiny">
                  {pickText(
                    lang,
                    "جلوگیری از ثبت سفارش یا برداشت تکراری در صورت کلیک مجدد یا قطعی اینترنت",
                    "Prevents duplicate orders or double charges on double-clicks or retries",
                    "Çift sipariş ve çift çekimi engeller"
                  )}
                </span>
              </div>
            </div>

            {settings.enable_coupons && (
              <div className="coupon-box">
                <div className="coupon-row">
                  <input
                    dir="ltr"
                    value={couponIn}
                    disabled={Boolean(appliedCoupon)}
                    placeholder={pickText(lang, "کد تخفیف (مثلاً VALIASR10)", "Promo code (VALIASR10)", "İndirim kodu")}
                    onChange={(e) => setCouponIn(e.target.value.toUpperCase())}
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      className="btn btn-line btn-s"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponIn("");
                      }}
                    >
                      {pickText(lang, "حذف", "Remove", "Kaldır")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-line btn-s"
                      disabled={couponBusy || !couponIn.trim()}
                      onClick={async () => {
                        setCouponBusy(true);
                        try {
                          const v = await validateCouponApi(couponIn.trim(), subtotal);
                          setAppliedCoupon(v);
                          toast(pickText(lang, `کد ${v.code} اعمال شد`, `Code ${v.code} applied`, `${v.code} uygulandı`));
                        } catch (ce) {
                          toast(ce instanceof Error ? ce.message : "کد تخفیف نامعتبر است");
                        } finally {
                          setCouponBusy(false);
                        }
                      }}
                    >
                      {couponBusy ? "…" : pickText(lang, "اعمال", "Apply", "Uygula")}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="totals" style={{ paddingTop: 6 }}>
              <div className="trow">
                <span>{pickText(lang, "جمع اقلام", "Items subtotal", "Ara toplam")}</span>
                <b>{fmtToman(lang, subtotal)}</b>
              </div>
              {itemSavings > 0 && (
                <div className="trow" style={{ color: "var(--c-sale)" }}>
                  <span>{pickText(lang, "سود شما از تخفیف کالاها", "Product savings", "Ürün indirimi")}</span>
                  <b style={{ color: "var(--c-sale)" }}>−{fmtToman(lang, itemSavings)}</b>
                </div>
              )}
              {discount > 0 && appliedCoupon && (
                <div className="trow" style={{ color: "var(--val-green)" }}>
                  <span>
                    {pickText(lang, "کد تخفیف", "Promo", "Kupon")} (<span dir="ltr">{appliedCoupon.code}</span>)
                  </span>
                  <b style={{ color: "var(--val-green)" }}>−{fmtToman(lang, discount)}</b>
                </div>
              )}
              <div className="trow">
                <span>{pickText(lang, "هزینه ارسال", "Delivery fee", "Teslimat")}</span>
                <b style={{ color: shipping === 0 ? "var(--val-green)" : undefined }}>
                  {shipping ? fmtToman(lang, shipping) : loyaltyFree ? pickText(lang, "رایگان (هدیه وفاداری)", "Free (Loyalty)", "Ücretsiz") : pickText(lang, "رایگان", "Free", "Ücretsiz")}
                </b>
              </div>
              <div className="trow big">
                <span>{pickText(lang, "مبلغ قابل پرداخت", "Total payable", "Toplam")}</span>
                <b>{fmtToman(lang, finalTotal)}</b>
              </div>
            </div>

            {err && <p className="auth-err">{err}</p>}

            <div style={{ marginTop: 18 }}>
              <button
                className="btn btn-val-primary btn-block"
                type="submit"
                disabled={submitting || !canCheckoutNow}
              >
                <Icon name={paymentMethod === "online" ? "lock" : "check"} size={17} />
                <span>
                  {!canCheckoutNow
                    ? (settings.closed_reason === "outside_hours"
                        ? pickText(lang, `فروشگاه بسته است (${settings.open_time} تا ${settings.close_time})`, `Closed (${settings.open_time}–${settings.close_time})`, "Kapalı")
                        : pickText(lang, "ثبت سفارش موقتاً بسته است", "Store paused", "Kapalı"))
                    : submitting
                      ? pickText(lang, "در حال پردازش امن…", "Processing safely…", "İşleniyor…")
                      : paymentMethod === "online"
                        ? pickText(lang, `تأیید و پرداخت آنلاین (${fmtToman(lang, finalTotal)})`, `Pay Online (${fmtToman(lang, finalTotal)})`, "Online Öde")
                        : pickText(lang, `ثبت سفارش (پرداخت درب منزل · ${fmtToman(lang, finalTotal)})`, `Place COD Order (${fmtToman(lang, finalTotal)})`, "Kapıda Ödemeli Sipariş")}
                </span>
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
