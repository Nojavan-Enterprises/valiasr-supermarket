"use client";

import { useCallback, useEffect, useState } from "react";
import {
  adminExportOrdersCsv,
  adminOrdersApi,
  adminUpdateOrderApi,
  type AdminOrdersPage,
} from "@/lib/api";
import { fmtDate, fmtNum, fmtTime, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { googleMapsNavUrl, googleMapsViewUrl, hasCoords, imgUrl, neshanNavUrl, type OrderStatus } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { MapPreview } from "@/components/MapPreview";
import { Pagination } from "@/components/Pagination";

type Filter = "active" | "delivered" | "cancelled" | "all";

export default function AdminOrdersPage() {
  const { lang, toast } = useTiffany();
  const [data, setData] = useState<AdminOrdersPage | null>(null);
  const [filter, setFilter] = useState<Filter>("active");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [openMapId, setOpenMapId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await adminOrdersApi(page, 10, filter, q.trim()));
    } catch {}
  }, [page, filter, q]);

  useEffect(() => {
    const t = window.setTimeout(load, q ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [load, q]);

  const setStatus = async (id: number, code: string, status: OrderStatus, adminNote?: string) => {
    try {
      await adminUpdateOrderApi(id, status, adminNote);
      toast(`${code} → ${status}`);
      load();
    } catch {}
  };

  const filters: { id: Filter; label: string }[] = [
    { id: "active", label: pickText(lang, "فعال", "Active", "Aktif") },
    { id: "delivered", label: pickText(lang, "تحویل‌شده", "Delivered", "Teslim") },
    { id: "cancelled", label: pickText(lang, "لغوشده", "Cancelled", "İptal") },
    { id: "all", label: pickText(lang, "همه", "All", "Tümü") },
  ];

  const counts = data?.counts ?? { new: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 };
  const list = data?.items ?? [];

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">{pickText(lang, "صف ارسال و پرداخت", "Fulfilment & Payments", "Kargo ve Ödemeler")}</p>
          <h1>{pickText(lang, "مدیریت سفارش‌ها", "Orders", "Siparişler")}</h1>
        </div>
        <div className="tadm-acts">
          <button
            type="button"
            className="btn btn-line btn-s"
            onClick={() => adminExportOrdersCsv().catch(() => toast("Export failed"))}
          >
            <Icon name="download" size={16} />
            <span>{pickText(lang, "خروجی اکسل (CSV)", "Export CSV", "CSV İndir")}</span>
          </button>
          <button type="button" className="btn btn-line btn-s" onClick={load}>
            <Icon name="refresh" size={16} />
            <span>{pickText(lang, "بروزرسانی", "Refresh", "Yenile")}</span>
          </button>
        </div>
      </header>

      <section className="tadm-kpis">
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "جدید", "New", "Yeni")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.new)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "در حال آماده‌سازی", "Preparing", "Hazırlanıyor")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.confirmed)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "ارسال‌شده", "Shipped", "Kargoda")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.shipped)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "تحویل‌شده", "Delivered", "Teslim")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.delivered)}</strong>
        </div>
      </section>

      <div className="tadm-toolbar">
        <div className="tadm-seg">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              className={filter === f.id ? "on" : undefined}
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="tadm-search">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={q}
            placeholder={pickText(lang, "کد سفارش، نام، موبایل یا کد رهگیری…", "Code, name, phone or Ref ID…", "Ara…")}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>

      {list.length ? (
        <>
          <div className="tadm-grid">
            {list.map((o) => {
              const draftNote = noteDrafts[o.id] ?? o.admin_note ?? "";
              return (
                <article key={o.id} className="tadm-card">
                  <div className="tadm-card-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <b className="tadm-code" dir="ltr">{o.code}</b>
                      <span className={`pay-pill pay-pill--${o.payment_status === "cod_pending" ? "pending" : o.payment_status || "unpaid"}`}>
                        {o.payment_status === "paid"
                          ? pickText(lang, "پرداخت‌شده", "Paid", "Ödendi")
                          : o.payment_method === "cod"
                            ? pickText(lang, "درب منزل (COD)", "COD", "Kapıda")
                            : pickText(lang, "پرداخت‌نشده", "Unpaid", "Ödenmedi")}
                      </span>
                    </div>
                    <span className={`tadm-pill tadm-pill--${o.status}`}>{o.status}</span>
                  </div>

                  <div className="tadm-order-meta">
                    <p className="tadm-meta">
                      <b>{o.customer_name}</b> ·{" "}
                      <a href={`tel:${o.customer_phone}`} dir="ltr" style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>
                        {o.customer_phone}
                      </a>
                    </p>
                    <p className="tiny">
                      {fmtDate(lang, o.placed)} — {fmtTime(lang, o.placed)}
                    </p>
                    <p className="tiny">
                      {o.address?.city} — {o.address?.line} {o.address?.postal ? `(${o.address.postal})` : ""}
                    </p>
                    <div className="adm-map-acts">
                      {googleMapsNavUrl(o.address) && (
                        <a
                          href={googleMapsNavUrl(o.address)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="adm-map-btn adm-map-btn--primary"
                        >
                          <Icon name="pin" size={13} />
                          <span>
                            {hasCoords(o.address)
                              ? pickText(lang, "مسیریابی در گوگل مپ", "Navigate in Google Maps", "Google Maps")
                              : pickText(lang, "جستجو در گوگل مپ", "Find in Google Maps", "Google Maps")}
                          </span>
                        </a>
                      )}
                      {hasCoords(o.address) && (
                        <>
                          <a
                            href={googleMapsViewUrl(o.address)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="adm-map-btn"
                          >
                            <Icon name="external" size={12} />
                            <span>{pickText(lang, "مشاهده پین", "View pin", "Pin")}</span>
                          </a>
                          <a
                            href={neshanNavUrl(o.address)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="adm-map-btn"
                          >
                            <span>{pickText(lang, "مسیریابی نشان", "Neshan", "Neshan")}</span>
                          </a>
                          <button
                            type="button"
                            className="adm-map-btn"
                            onClick={() => setOpenMapId(openMapId === o.id ? null : o.id)}
                          >
                            <span>{openMapId === o.id ? pickText(lang, "بستن نقشه", "Hide map", "Gizle") : pickText(lang, "پیش‌نمایش نقشه", "Show map", "Harita")}</span>
                          </button>
                        </>
                      )}
                    </div>
                    {hasCoords(o.address) && openMapId === o.id && (
                      <div style={{ marginTop: 8 }}>
                        <MapPreview lat={o.address.lat} lng={o.address.lng} height={175} />
                      </div>
                    )}
                    {o.coupon_code && (o.discount ?? 0) > 0 && (
                      <p className="tiny" style={{ color: "var(--c-sage)" }}>
                        Coupon <b dir="ltr">{o.coupon_code}</b>: −{fmtToman(lang, o.discount ?? 0)}
                      </p>
                    )}
                    {o.delivery_slot && <p className="tiny">🕒 {o.delivery_slot}</p>}
                    {o.idempotency_key && <p className="tiny" dir="ltr">Idempotency: <code>{o.idempotency_key.slice(0, 18)}…</code></p>}
                    {o.payment_ref_id && (
                      <p className="tiny" dir="ltr">
                        ZarinPal Ref: <b>{o.payment_ref_id}</b> {o.payment_card_pan ? `· ${o.payment_card_pan}` : ""}
                      </p>
                    )}
                  </div>

                  <div className="tadm-order-lines">
                    {o.items.map((it, idx) => (
                      <div key={idx} className="tadm-order-line">
                        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                          {it.img && (
                            <img
                              src={imgUrl(it.img, 480)}
                              alt=""
                              width={34}
                              height={44}
                              style={{ borderRadius: 6, objectFit: "cover", flexShrink: 0 }}
                            />
                          )}
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                            {it.qty}× {pickTri(lang, it.name)} <small dir="ltr">({it.size})</small>
                          </span>
                        </div>
                        <b style={{ whiteSpace: "nowrap" }}>{fmtToman(lang, it.price * it.qty)}</b>
                      </div>
                    ))}
                  </div>

                  {o.note && <p className="tiny" style={{ fontStyle: "italic" }}>“{o.note}”</p>}

                  <div className="tadm-note-row">
                    <input
                      className="tadm-note-in"
                      value={draftNote}
                      placeholder={pickText(lang, "یادداشت داخلی (نام پیک، توضیحات تحویل…)", "Internal note (tracking number…)", "Stüdyo notu…")}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))}
                    />
                    {draftNote !== (o.admin_note ?? "") && (
                      <button
                        type="button"
                        className="btn btn-line btn-s"
                        onClick={() => setStatus(o.id, o.code, o.status, draftNote)}
                      >
                        {pickText(lang, "ذخیره", "Save", "Kaydet")}
                      </button>
                    )}
                  </div>

                  <div className="tadm-card-foot">
                    <b className="tadm-price">{fmtToman(lang, o.total)}</b>
                    <div className="tadm-acts">
                      {o.status === "new" && (
                        <button type="button" className="btn btn-val-primary btn-s" onClick={() => setStatus(o.id, o.code, "confirmed")}>
                          {pickText(lang, "تأیید و آماده‌سازی", "Confirm", "Onayla")}
                        </button>
                      )}
                      {o.status === "confirmed" && (
                        <button type="button" className="btn btn-val-primary btn-s" onClick={() => setStatus(o.id, o.code, "shipped")}>
                          {pickText(lang, "ارسال با پیک", "Shipped", "Kargoda")}
                        </button>
                      )}
                      {o.status === "shipped" && (
                        <button type="button" className="btn btn-val-primary btn-s" onClick={() => setStatus(o.id, o.code, "delivered")}>
                          {pickText(lang, "تحویل شد", "Delivered", "Teslim")}
                        </button>
                      )}
                      {o.status !== "cancelled" && o.status !== "delivered" && (
                        <button type="button" className="btn btn-line btn-s" onClick={() => setStatus(o.id, o.code, "cancelled")}>
                          {pickText(lang, "لغو", "Cancel", "İptal")}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {data && <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />}
        </>
      ) : (
        <div className="tadm-empty">
          <Icon name="box" size={28} />
          <p className="tiny">{pickText(lang, "سفارشی در این بخش نیست.", "No orders in this filter.", "Bu filtrede sipariş yok.")}</p>
        </div>
      )}
    </div>
  );
}
