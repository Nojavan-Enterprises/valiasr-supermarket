"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchMyOrdersApi, trackOrderApi, zarinpalRequestApi, type MyOrdersPage } from "@/lib/api";
import { fmtDate, fmtNum, fmtTime, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { googleMapsViewUrl, hasCoords, imgUrl, type OrderDTO, type OrderStatus } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { Pagination } from "@/components/Pagination";

type OrderTab = "all" | "active" | "delivered" | "cancelled";

const STAGE_INDEX: Record<OrderStatus, number> = {
  new: 0,
  confirmed: 1,
  shipped: 2,
  delivered: 4,
  cancelled: -1,
};

const STATUS_DOT: Record<OrderStatus, string> = {
  new: "var(--c-amber)",
  confirmed: "var(--c-slate)",
  shipped: "var(--c-espresso)",
  delivered: "var(--c-sage)",
  cancelled: "var(--c-crimson)",
};

export default function OrdersPage() {
  const { lang, user, orders, refreshOrders, recordOrder, toast } = useTiffany();
  const [tab, setTab] = useState<OrderTab>("all");
  const [page, setPage] = useState(1);
  const [serverPage, setServerPage] = useState<MyOrdersPage | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [payingCode, setPayingCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState("");
  const [tracking, setTracking] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchMyOrdersApi(page, 6, tab).then(setServerPage).catch(() => {});
  }, [user, page, tab]);

  const stages = [
    {
      short: pickText(lang, "ثبت", "Placed", "Alındı"),
      name: pickText(lang, "ثبت شد", "Order placed", "Sipariş alındı"),
      note: pickText(lang, "سفارشت رسید دستمون و در صف آماده‌سازی سوپرمارکت قرار گرفت.", "We received your order and queued it at the studio.", "Siparişin bize ulaştı."),
    },
    {
      short: pickText(lang, "آماده‌سازی", "Preparing", "Hazırlık"),
      name: pickText(lang, "داریم آماده‌ش می‌کنیم", "Preparing", "Hazırlanıyor"),
      note: pickText(lang, "اقلام سفارش کنترل تاریخ و بسته‌بندی می‌شن.", "Pieces are inspected and wrapped in studio packaging.", "Atölyede paketleniyor."),
    },
    {
      short: pickText(lang, "پیک", "Courier", "Kurye"),
      name: pickText(lang, "دست پیک", "With courier", "Kuryede"),
      note: pickText(lang, "تحویل پیک شد و به سمت آدرست راه افتاد.", "Handed to the courier and on its way.", "Kuryeye teslim edildi."),
    },
    {
      short: pickText(lang, "توی راه", "Transit", "Yolda"),
      name: pickText(lang, "توی راه", "Out for delivery", "Dağıtımda"),
      note: pickText(lang, "پیک قبل از رسیدن باهات تماس می‌گیره.", "The courier will call before arriving.", "Kurye gelmeden arayacak."),
    },
    {
      short: pickText(lang, "تحویل", "Delivered", "Teslim"),
      name: pickText(lang, "تحویل شد", "Delivered", "Teslim edildi"),
      note: pickText(lang, "تا ۷ روز بعد از تحویل امکان تعویض داری.", "7-day studio exchanges are open.", "7 gün değişim hakkın var."),
    },
  ];

  const totalAll = user && serverPage ? serverPage.counts.all : orders.length;
  const activeCount = user && serverPage
    ? serverPage.counts.active
    : orders.filter((o) => ["new", "confirmed", "shipped"].includes(o.status)).length;
  const deliveredCount = user && serverPage
    ? serverPage.counts.delivered
    : orders.filter((o) => o.status === "delivered").length;

  const guestFiltered = orders.filter((o) => {
    if (tab === "active") return ["new", "confirmed", "shipped"].includes(o.status);
    if (tab === "delivered") return o.status === "delivered";
    if (tab === "cancelled") return o.status === "cancelled";
    return true;
  });
  const filteredOrders = user && serverPage ? serverPage.items : guestFiltered;

  const handlePayNow = async (orderCode: string) => {
    setPayingCode(orderCode);
    try {
      const pay = await zarinpalRequestApi(orderCode, window.location.origin);
      window.location.href = pay.payment_url;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Payment error");
      setPayingCode(null);
    }
  };

  const copyCode = (c: string) => {
    try {
      navigator.clipboard?.writeText(c);
      toast(`${c} ${pickText(lang, "کپی شد", "copied", "kopyalandı")}`);
    } catch {}
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !phone.trim()) return;
    setTracking(true);
    try {
      const found = await trackOrderApi(code.trim(), phone.trim());
      recordOrder(found);
      setTab("all");
      setExpanded(found.code);
      setCode("");
      toast(pickText(lang, `سفارش ${found.code} پیدا شد`, `Found order ${found.code}`, `Sipariş ${found.code} bulundu`));
    } catch {
      toast(pickText(lang, "سفارشی با این کد و شماره پیدا نشد", "Order not found", "Sipariş bulunamadı"));
    } finally {
      setTracking(false);
    }
  };

  const tabs: { id: OrderTab; label: string }[] = [
    { id: "all", label: pickText(lang, "همه", "All", "Tümü") },
    { id: "active", label: pickText(lang, "در جریان", "Active", "Aktif") },
    { id: "delivered", label: pickText(lang, "تحویل‌شده", "Delivered", "Teslim") },
    { id: "cancelled", label: pickText(lang, "لغوشده", "Cancelled", "İptal") },
  ];

  const renderCard = (o: OrderDTO) => {
    const idx = STAGE_INDEX[o.status] ?? 0;
    const isCancelled = o.status === "cancelled";
    const statusLabel = isCancelled
      ? pickText(lang, "لغو شد", "Cancelled", "İptal edildi")
      : stages[Math.min(stages.length - 1, Math.max(0, idx))].name;
    const isOpen = expanded === o.code;
    const payStatus = o.payment_status || "unpaid";
    const isCod = o.payment_method === "cod";
    const needsPay = !isCancelled && !isCod && payStatus !== "paid";
    const itemCount = o.items.reduce((acc, it) => acc + (it.qty || 1), 0);

    return (
      <article key={o.code} className="ord-card" style={{ ["--dot" as string]: STATUS_DOT[o.status] }}>
        <div className="ord-head">
          <div className="ord-head-id">
            <button
              type="button"
              className="ord-code-btn"
              onClick={() => copyCode(o.code)}
              title={pickText(lang, "کپی کد سفارش", "Copy order code", "Kodu kopyala")}
            >
              <span dir="ltr">{o.code}</span>
            </button>
            <span className="tiny">
              {fmtDate(lang, o.placed)} · {fmtTime(lang, o.placed)}
            </span>
          </div>

          <div className="ord-badges">
            <span className={`pay-pill pay-pill--${payStatus === "cod_pending" ? "pending" : payStatus}`}>
              {payStatus === "paid"
                ? pickText(lang, "پرداخت‌شده (آنلاین)", "Paid (Online)", "Ödendi")
                : isCod
                  ? pickText(lang, "پرداخت درب منزل", "Pay at Door (COD)", "Kapıda Ödeme")
                  : payStatus === "failed"
                    ? pickText(lang, "پرداخت ناموفق", "Failed", "Başarısız")
                    : pickText(lang, "در انتظار پرداخت", "Unpaid", "Ödenmedi")}
            </span>
            <span className="ord-status-pill">
              <i />
              <span>{statusLabel}</span>
            </span>
          </div>
        </div>

        {/* Visual 5-step horizontal progress bar */}
        {!isCancelled && (
          <div className="ord-hsteps" aria-label={statusLabel}>
            {stages.map((st, i) => {
              const cls = i < idx ? "is-done" : i === idx ? "is-now" : "";
              return (
                <div key={st.short} className={`ord-hstep ${cls}`}>
                  <div className="ord-hstep-bar" />
                  <span>{st.short}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Crisp items list with thumbnails */}
        <div className="ord-items">
          {o.items.map((it, k) => (
            <div key={k} className="ord-item">
              <div className="ord-item-img">
                {it.img && <img src={imgUrl(it.img, 480)} alt={pickTri(lang, it.name)} loading="lazy" />}
              </div>
              <div className="ord-item-body">
                <b>{pickTri(lang, it.name)}</b>
                <span className="tiny">
                  {pickText(lang, "سایز", "Size", "Beden")} <span dir="ltr">{it.size}</span> ·{" "}
                  {fmtNum(lang, it.qty)} {pickText(lang, "عدد", "qty", "adet")}
                </span>
              </div>
              <span className="ord-item-price">{fmtToman(lang, it.price * it.qty)}</span>
            </div>
          ))}
        </div>

        {/* Card footer: summary + actions */}
        <div className="ord-foot">
          <div className="ord-total">
            <span className="tiny">
              {fmtNum(lang, itemCount)} {pickText(lang, "کالا", "items", "ürün")}
              {o.address?.city ? ` · ${o.address.city}` : ""}
            </span>
            <b>{fmtToman(lang, o.total)}</b>
          </div>

          <div className="ord-acts">
            {needsPay && (
              <button
                type="button"
                className="btn btn-ink btn-s"
                disabled={payingCode === o.code}
                onClick={() => handlePayNow(o.code)}
              >
                <Icon name="card" size={15} />
                <span>
                  {payingCode === o.code
                    ? "…"
                    : pickText(lang, "پرداخت با زرین‌پال", "Pay via ZarinPal", "Öde")}
                </span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-line btn-s"
              aria-expanded={isOpen}
              onClick={() => setExpanded(isOpen ? null : o.code)}
            >
              <span>
                {isOpen
                  ? pickText(lang, "بستن جزئیات", "Hide details", "Gizle")
                  : pickText(lang, "جزئیات و رهگیری", "Tracking & details", "Detaylar")}
              </span>
              <Icon name="chevD" size={14} cls={isOpen ? "ico-rot" : ""} />
            </button>
          </div>
        </div>

        {/* Expanded Timeline & Payment Details */}
        {isOpen && (
          <div className="ord-drawer form-slide">
            <div className="ord-drawer-grid">
              <div className="ord-drawer-box">
                <p className="eyebrow">{pickText(lang, "اطلاعات ارسال و پرداخت", "Delivery & Payment", "Teslimat & Ödeme")}</p>
                <div className="trow">
                  <span>{pickText(lang, "گیرنده", "Recipient", "Alıcı")}</span>
                  <b>{o.customer_name}</b>
                </div>
                <div className="trow">
                  <span>{pickText(lang, "شماره تماس", "Phone", "Telefon")}</span>
                  <b dir="ltr">{o.customer_phone}</b>
                </div>
                <div className="trow">
                  <span>{pickText(lang, "آدرس", "Address", "Adres")}</span>
                  <b style={{ textAlign: "end" }}>
                    {o.address?.city}، {o.address?.line}
                  </b>
                </div>
                {hasCoords(o.address) && (
                  <div className="trow">
                    <span>{pickText(lang, "موقعیت نقشه", "Map location", "Konum")}</span>
                    <a
                      href={googleMapsViewUrl(o.address)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "var(--val-green)", fontWeight: 600, fontSize: 12.5 }}
                    >
                      {pickText(lang, "مشاهده در گوگل مپ ↗", "Open in Google Maps ↗", "Haritada aç ↗")}
                    </a>
                  </div>
                )}
                {o.coupon_code && (o.discount ?? 0) > 0 && (
                  <div className="trow" style={{ color: "var(--c-sage)" }}>
                    <span>{pickText(lang, "کد تخفیف", "Coupon", "Kupon")} (<span dir="ltr">{o.coupon_code}</span>)</span>
                    <b style={{ color: "var(--c-sage)" }}>−{fmtToman(lang, o.discount ?? 0)}</b>
                  </div>
                )}
                {o.delivery_slot && (
                  <div className="trow">
                    <span>{pickText(lang, "بازه تحویل", "Delivery slot", "Teslimat")}</span>
                    <b>{o.delivery_slot}</b>
                  </div>
                )}
                <div className="trow">
                  <span>{pickText(lang, "روش پرداخت", "Payment method", "Ödeme")}</span>
                  <b>{isCod ? pickText(lang, "پرداخت درب منزل (کارت‌خوان / نقدی)", "Cash / POS on Delivery", "Kapıda") : pickText(lang, "آنلاین (زرین‌پال)", "Online (ZarinPal)", "Online")}</b>
                </div>
                {o.payment_ref_id && (
                  <div className="trow">
                    <span>{pickText(lang, "کد پیگیری زرین‌پال", "ZarinPal Ref ID", "Referans")}</span>
                    <b dir="ltr">{o.payment_ref_id}</b>
                  </div>
                )}
                {o.payment_card_pan && (
                  <div className="trow">
                    <span>{pickText(lang, "کارت بانکی", "Card", "Kart")}</span>
                    <b dir="ltr">{o.payment_card_pan}</b>
                  </div>
                )}
                {o.note && (
                  <div className="trow">
                    <span>{pickText(lang, "یادداشت", "Note", "Not")}</span>
                    <b>{o.note}</b>
                  </div>
                )}
              </div>

              {!isCancelled && (
                <div className="ord-drawer-box">
                  <p className="eyebrow" style={{ marginBottom: 12 }}>
                    {pickText(lang, "مراحل ارسال", "Delivery timeline", "Kargo aşamaları")}
                  </p>
                  <div className="track">
                    {stages.map((st, i) => (
                      <div key={st.name} className={`step${i < idx ? " done" : i === idx ? " now" : ""}`}>
                        <b>{st.name}</b>
                        <span>{st.note}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="page-wide wrap">
      <div className="topgap" />

      <header className="ord-page-head">
        <div>
          <p className="eyebrow">{pickText(lang, "پیگیری و سوابق خرید", "Order Center", "Sipariş Merkezi")}</p>
          <h1 className="serif" style={{ fontSize: "clamp(28px, 5vw, 38px)", marginTop: 4 }}>
            {pickText(lang, "سفارش‌ها", "Orders", "Siparişler")}
          </h1>
        </div>

        <div className="ord-summary-pills">
          <div className="ord-stat-chip">
            <b>{fmtNum(lang, totalAll)}</b>
            <span>{pickText(lang, "کل", "Total", "Toplam")}</span>
          </div>
          <div className="ord-stat-chip">
            <b>{fmtNum(lang, activeCount)}</b>
            <span>{pickText(lang, "در جریان", "Active", "Aktif")}</span>
          </div>
          <div className="ord-stat-chip">
            <b>{fmtNum(lang, deliveredCount)}</b>
            <span>{pickText(lang, "تحویل‌شده", "Delivered", "Teslim")}</span>
          </div>
        </div>
      </header>

      <div className="ord-layout">
        <section className="ord-main">
          {!user && (
            <div className="account-banner">
              <div>
                <b style={{ fontSize: 14, display: "block" }}>
                  {pickText(lang, "وارد حساب کاربریت شو", "Sign in to sync your orders", "Siparişlerin için giriş yap")}
                </b>
                <span className="tiny">
                  {pickText(
                    lang,
                    "با ورود به حسابت، تاریخچه‌ی تمام سفارش‌هات روی هر دستگاهی در دسترسه.",
                    "Access your complete order history across every device.",
                    "Tüm sipariş geçmişine her cihazdan ulaş."
                  )}
                </span>
              </div>
              <Link href="/auth" className="btn btn-ink btn-s">
                {pickText(lang, "ورود / ثبت‌نام", "Sign in", "Giriş")}
              </Link>
            </div>
          )}

          {totalAll > 0 && (
            <div className="ord-filter-bar">
              <div className="tadm-seg">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={tab === t.id ? "on" : undefined}
                    onClick={() => { setTab(t.id); setPage(1); }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredOrders.length ? (
            <>
              <div className="ord-list">{filteredOrders.map(renderCard)}</div>
              {user && serverPage && (
                <Pagination page={serverPage.page} pages={serverPage.pages} total={serverPage.total} onChange={setPage} />
              )}
            </>
          ) : (
            <div className="ord-empty">
              <div className="ord-empty-ico">
                <Icon name="box" size={28} />
              </div>
              <h3>
                {orders.length
                  ? pickText(lang, "سفارشی در این دسته نیست", "No orders in this filter", "Bu filtrede sipariş yok")
                  : pickText(lang, "هنوز سفارشی ثبت نکردی", "No orders yet", "Henüz siparişin yok")}
              </h3>
              <p className="lede" style={{ maxWidth: 360 }}>
                {pickText(
                  lang,
                  "وقتی اولین سفارشت رو ثبت کنی، مراحل آماده‌سازی، ارسال پیک و رسید زرین‌پال همین‌جا نمایش داده می‌شه.",
                  "Once you place an order, live studio tracking and your ZarinPal receipt will appear right here.",
                  "İlk siparişini verdiğinde kargo takibi ve makbuzun burada görünecek."
                )}
              </p>
              <div style={{ height: 16 }} />
              {orders.length ? (
                <button type="button" className="btn btn-line btn-s" onClick={() => setTab("all")}>
                  {pickText(lang, "نمایش همه سفارش‌ها", "Show all orders", "Tümünü göster")}
                </button>
              ) : (
                <Link className="btn btn-ink btn-s" href="/shop">
                  {pickText(lang, "رفتن به فروشگاه", "Explore shop", "Mağazaya git")}
                </Link>
              )}
            </div>
          )}
        </section>

        {/* Sticky Sidebar: Track Order + Concierge Help */}
        <aside className="ord-aside">
          <div className="ord-track-card">
            <div className="ord-track-head">
              <span className="policy-ico">
                <Icon name="search" size={18} />
              </span>
              <div>
                <p className="eyebrow">{pickText(lang, "رهگیری سریع", "Quick lookup", "Hızlı takip")}</p>
                <h2>{pickText(lang, "پیگیری سفارش با کد", "Track an order", "Sipariş takibi")}</h2>
              </div>
            </div>
            <p className="tiny" style={{ marginBottom: 16 }}>
              {pickText(
                lang,
                "حتی اگه بدون ورود خرید کرده باشی، با کد سفارش و شماره تماس وضعیت لحظه‌ایش رو ببین.",
                "Checked out as a guest? Enter your TF code and phone number to check live status.",
                "Sipariş kodun ve telefon numaranla anlık durumu gör."
              )}
            </p>
            <form onSubmit={handleTrack}>
              <div className="field">
                <label>{pickText(lang, "کد سفارش", "Order code", "Sipariş kodu")}</label>
                <input dir="ltr" placeholder="VL-12345" value={code} required onChange={(e) => setCode(e.target.value)} />
              </div>
              <div className="field">
                <label>{pickText(lang, "شماره تماس", "Phone number", "Telefon")}</label>
                <input dir="ltr" placeholder="0912..." value={phone} required onChange={(e) => setPhone(e.target.value)} />
              </div>
              <button className="btn btn-ink btn-block" type="submit" disabled={tracking}>
                {tracking ? "…" : pickText(lang, "بررسی وضعیت سفارش", "Check status", "Durumu gör")}
              </button>
            </form>
          </div>

          <div className="ord-help-card">
            <p className="eyebrow">{pickText(lang, "نیاز به راهنمایی داری؟", "Need assistance?", "Yardım mı lazım?")}</p>
            <p className="tiny" style={{ margin: "6px 0 14px", lineHeight: 1.7 }}>
              {pickText(
                lang,
                "تا ۷ روز بعد از تحویل می‌تونی برای پیگیری سفارش یا پیگیری بسته با شعبه‌ها و پشتیبانی در تماس باشی.",
                "Reach our boutiques within 7 days of delivery for complimentary size exchanges.",
                "Teslimattan sonraki 7 gün içinde değişim için bize ulaş."
              )}
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link href="/tickets" className="btn btn-ink btn-s">
                <Icon name="ticket" size={14} />
                <span>{pickText(lang, "ثبت تیکت", "Open ticket", "Talep aç")}</span>
              </Link>
              <Link href="/contact" className="btn btn-line btn-s">
                {pickText(lang, "شعبه‌ها و تماس", "Boutiques", "Mağazalar")}
              </Link>
              <Link href="/terms" className="btn btn-quiet btn-s">
                {pickText(lang, "شرایط تعویض", "Return policy", "İade koşulları")}
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <div style={{ height: 48 }} />
    </div>
  );
}
