"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  adminDashboardApi,
  adminExportOrdersCsv,
  adminUpdateOrderApi,
  type AdminDashboardDTO,
} from "@/lib/api";
import { fmtDate, fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { googleMapsNavUrl, imgUrl, type OrderStatus } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { AdminRevenueChart, PaymentDonut } from "@/components/AdminRevenueChart";
import { Icon } from "@/components/Icon";

const NEXT_MAP: Partial<Record<OrderStatus, { next: OrderStatus; fa: string; en: string }>> = {
  new: { next: "confirmed", fa: "تأیید", en: "Confirm" },
  confirmed: { next: "shipped", fa: "ارسال پیک", en: "Ship" },
  shipped: { next: "delivered", fa: "تحویل شد", en: "Deliver" },
};

export default function AdminDashboardPage() {
  const { lang, toast } = useTiffany();
  const [days, setDays] = useState<number>(14);
  const [data, setData] = useState<AdminDashboardDTO | null>(null);
  const [rankTab, setRankTab] = useState<"products" | "categories">("products");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (d = days) => {
    setRefreshing(true);
    try {
      setData(await adminDashboardApi(d));
    } catch {
    } finally {
      setRefreshing(false);
    }
  }, [days]);

  useEffect(() => {
    load(days);
    const t = window.setInterval(() => load(days), 15000);
    return () => window.clearInterval(t);
  }, [load, days]);

  const advance = async (id: number, code: string, next: OrderStatus) => {
    try {
      await adminUpdateOrderApi(id, next);
      toast(`${code} → ${next}`);
      load(days);
    } catch {}
  };

  const growth = data?.revenue_growth ?? 0;
  const pay = data?.payment_breakdown ?? { online_count: 0, online_revenue: 0, cod_count: 0, cod_revenue: 0 };
  const stMap = data?.status_breakdown ?? { new: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 };
  const stTotal = Math.max(1, stMap.new + stMap.confirmed + stMap.shipped + stMap.delivered + stMap.cancelled);

  const statusRows = [
    { key: "new", label: pickText(lang, "جدید", "New", "Yeni"), val: stMap.new, color: "#F59E0B" },
    { key: "confirmed", label: pickText(lang, "آماده‌سازی", "Preparing", "Hazırlık"), val: stMap.confirmed, color: "#3B82F6" },
    { key: "shipped", label: pickText(lang, "دست پیک", "Shipped", "Kuryede"), val: stMap.shipped, color: "#EA4C2B" },
    { key: "delivered", label: pickText(lang, "تحویل‌شده", "Delivered", "Teslim"), val: stMap.delivered, color: "#1D9A56" },
    { key: "cancelled", label: pickText(lang, "لغوشده", "Cancelled", "İptal"), val: stMap.cancelled, color: "#94A3B8" },
  ];

  const topProducts = data?.top_products ?? [];
  const catSales = data?.category_sales ?? [];
  const lowStock = data?.low_stock_items ?? [];
  const recentOrders = data?.recent_orders ?? [];
  const maxProdRev = Math.max(1, ...topProducts.map((p) => p.revenue));

  return (
    <div className="adm-dash">
      {/* Slim Header Row */}
      <div className="adm-top-row">
        <div>
          <h1>{pickText(lang, "نمای کلی فروش", "Sales Overview", "Genel Bakış")}</h1>
          <p className="adm-panel-sub">
            {pickText(lang, "گزارش زنده درآمد، سفارش‌ها، انبار و پشتیبانی سوپرمارکت ولیعصر", "Live revenue, orders, inventory & support metrics", "Canlı satış özeti")}
          </p>
        </div>
        <div className="adm-top-acts">
          <button
            type="button"
            className="adm-btn adm-btn--line"
            onClick={() => adminExportOrdersCsv().catch(() => toast("Export failed"))}
          >
            <Icon name="download" size={14} />
            <span>{pickText(lang, "خروجی CSV", "Export CSV", "CSV")}</span>
          </button>
          <button type="button" className="adm-btn adm-btn--line" onClick={() => load(days)} disabled={refreshing}>
            <Icon name="refresh" size={14} />
            <span>{refreshing ? "…" : pickText(lang, "بروزرسانی", "Refresh", "Yenile")}</span>
          </button>
          <Link href="/admin/products" className="adm-btn adm-btn--primary">
            <Icon name="plus" size={14} />
            <span>{pickText(lang, "کالای جدید", "New item", "Yeni ürün")}</span>
          </Link>
        </div>
      </div>

      {/* 1. Compact 4-KPI Stat Strip */}
      <section className="adm-kpi-strip">
        <div className="adm-stat">
          <div className="adm-stat-top">
            <span>{pickText(lang, "درآمد کل", "Total Revenue", "Toplam Gelir")}</span>
            <span className={`adm-delta${growth > 0 ? " is-up" : growth < 0 ? " is-down" : ""}`} dir="ltr">
              {growth > 0 ? `+${growth}%` : `${growth}%`}
            </span>
          </div>
          <strong className="adm-stat-val">{fmtToman(lang, data?.revenue ?? 0)}</strong>
          <small className="adm-stat-foot">
            {pickText(lang, "امروز:", "Today:", "Bugün:")} {fmtToman(lang, data?.revenue_today ?? 0)}
          </small>
        </div>

        <Link href="/admin/orders" className="adm-stat adm-stat--link">
          <div className="adm-stat-top">
            <span>{pickText(lang, "سفارش‌های فعال", "Active Orders", "Aktif Sipariş")}</span>
            <span className="adm-subtle-badge">{fmtNum(lang, data?.orders_total ?? 0)} {pickText(lang, "کل", "total", "top")}</span>
          </div>
          <strong className="adm-stat-val">{fmtNum(lang, data?.orders_active ?? 0)}</strong>
          <small className="adm-stat-foot">
            {pickText(lang, "سفارش‌های امروز:", "Today:", "Bugün:")} {fmtNum(lang, data?.orders_today ?? 0)}
          </small>
        </Link>

        <div className="adm-stat">
          <div className="adm-stat-top">
            <span>{pickText(lang, "میانگین سبد خرید", "Avg Order Value", "Ort. Sepet")}</span>
            <Icon name="bag" size={14} />
          </div>
          <strong className="adm-stat-val">{fmtToman(lang, data?.avg_order_value ?? 0)}</strong>
          <small className="adm-stat-foot">
            {fmtNum(lang, data?.products_visible ?? 0)} {pickText(lang, "کالای فعال در قفسه", "active items", "aktif ürün")}
          </small>
        </div>

        <Link href="/admin/traffic" className="adm-stat adm-stat--link">
          <div className="adm-stat-top">
            <span>{pickText(lang, "بازدید و مشتریان", "Visits & Users", "Ziyaret")}</span>
            <Icon name="chart" size={14} />
          </div>
          <strong className="adm-stat-val">{fmtNum(lang, data?.traffic_hits ?? 0)}</strong>
          <small className="adm-stat-foot">
            {fmtNum(lang, data?.users_total ?? 0)} {pickText(lang, "مشتری", "users", "müşteri")} ·{" "}
            {fmtNum(lang, data?.chat_unread ?? 0)} {pickText(lang, "چت جدید", "chats", "sohbet")}
          </small>
        </Link>
      </section>

      {/* 2. Primary Analytics Row: Revenue Line/Area Chart + Payment & Status Breakdown */}
      <div className="adm-analytics-row">
        <AdminRevenueChart
          series={data?.revenue_series ?? []}
          days={days}
          onDaysChange={setDays}
        />

        <section className="adm-panel adm-breakdown-panel">
          <div className="adm-panel-head" style={{ marginBottom: 12 }}>
            <div>
              <h2>{pickText(lang, "روش‌های پرداخت و وضعیت", "Payments & Status", "Ödeme ve Durum")}</h2>
              <p className="adm-panel-sub">{pickText(lang, "سهم آنلاین زرین‌پال در برابر درب منزل", "ZarinPal vs Cash on Delivery", "Online vs Kapıda")}</p>
            </div>
          </div>

          <PaymentDonut
            onlineRevenue={pay.online_revenue}
            codRevenue={pay.cod_revenue}
            onlineCount={pay.online_count}
            codCount={pay.cod_count}
          />

          <div className="adm-divider" />

          <div className="adm-status-block">
            <div className="adm-status-bar-multi" aria-hidden="true">
              {statusRows.map((sr) =>
                sr.val > 0 ? (
                  <span
                    key={sr.key}
                    style={{ width: `${(sr.val / stTotal) * 100}%`, background: sr.color }}
                    title={`${sr.label}: ${sr.val}`}
                  />
                ) : null
              )}
            </div>
            <div className="adm-status-legend">
              {statusRows.map((sr) => (
                <div key={sr.key} className="adm-st-chip">
                  <i style={{ background: sr.color }} />
                  <span>{sr.label}</span>
                  <b>{fmtNum(lang, sr.val)}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 3. Secondary Insights Row: Top Products/Categories + Low Stock & Support Pulse */}
      <div className="adm-insights-row">
        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2>{pickText(lang, "پرفروش‌ها", "Top Performance", "En Çok Satanlar")}</h2>
              <p className="adm-panel-sub">{pickText(lang, "بر اساس مجموع فروش سفارش‌های ثبت‌شده", "Ranked by total revenue", "Gelire göre")}</p>
            </div>
            <div className="adm-mini-seg">
              <button type="button" className={rankTab === "products" ? "on" : undefined} onClick={() => setRankTab("products")}>
                {pickText(lang, "کالاها", "Products", "Ürünler")}
              </button>
              <button type="button" className={rankTab === "categories" ? "on" : undefined} onClick={() => setRankTab("categories")}>
                {pickText(lang, "دسته‌ها", "Aisles", "Kategoriler")}
              </button>
            </div>
          </div>

          {rankTab === "products" ? (
            topProducts.length ? (
              <div className="adm-rank-list">
                {topProducts.map((p) => (
                  <div key={p.id} className="adm-rank-row">
                    <div className="adm-rank-thumb">
                      {p.img && <img src={imgUrl(p.img, 480)} alt="" />}
                    </div>
                    <div className="adm-rank-info">
                      <div className="adm-rank-top">
                        <b>{pickTri(lang, p.name)}</b>
                        <span className="adm-rank-rev">{fmtToman(lang, p.revenue)}</span>
                      </div>
                      <div className="adm-rank-bot">
                        <small>{fmtNum(lang, p.units_sold)} {pickText(lang, "فروش", "sold", "satış")} · {p.unit}</small>
                        <div className="adm-rank-bar">
                          <span style={{ width: `${Math.max(8, Math.round((p.revenue / maxProdRev) * 100))}%` }} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="adm-empty-inline">
                {pickText(lang, "هنوز فروشی برای رتبه‌بندی کالاها ثبت نشده است.", "No product sales recorded yet.", "Henüz satış yok.")}
              </p>
            )
          ) : catSales.length ? (
            <div className="adm-rank-list">
              {catSales.map((c) => (
                <div key={c.id} className="adm-rank-row">
                  <div className="adm-rank-info">
                    <div className="adm-rank-top">
                      <b>{pickTri(lang, c.name)}</b>
                      <span className="adm-rank-rev">{fmtToman(lang, c.revenue)} ({fmtNum(lang, c.share)}%)</span>
                    </div>
                    <div className="adm-rank-bot">
                      <small>{fmtNum(lang, c.units)} {pickText(lang, "کالا", "items", "ürün")}</small>
                      <div className="adm-rank-bar">
                        <span style={{ width: `${Math.max(6, c.share)}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="adm-empty-inline">
              {pickText(lang, "هنوز فروش دسته‌بندی ثبت نشده است.", "No category sales yet.", "Henüz veri yok.")}
            </p>
          )}
        </section>

        <section className="adm-panel">
          <div className="adm-panel-head">
            <div>
              <h2>{pickText(lang, "وضعیت انبار و پشتیبانی", "Inventory & Support Pulse", "Stok ve Destek")}</h2>
              <p className="adm-panel-sub">{pickText(lang, "موارد نیازمند توجه سریع مدیر", "Items needing quick attention", "Hızlı aksiyonlar")}</p>
            </div>
            <Link href="/admin/products" className="adm-text-link">
              {pickText(lang, "مدیریت انبار", "Inventory", "Stok")}
            </Link>
          </div>

          <div className="adm-pulse-grid">
            <Link href="/admin/chat" className="adm-pulse-tile">
              <Icon name="headset" size={16} />
              <div>
                <b>{fmtNum(lang, data?.chat_unread ?? 0)}</b>
                <span>{pickText(lang, "چت خوانده‌نشده", "Unread chat", "Sohbet")}</span>
              </div>
            </Link>
            <Link href="/admin/tickets" className="adm-pulse-tile">
              <Icon name="ticket" size={16} />
              <div>
                <b>{fmtNum(lang, data?.tickets_open ?? 0)}</b>
                <span>{pickText(lang, "تیکت باز", "Open tickets", "Talep")}</span>
              </div>
            </Link>
            <Link href="/admin/reviews" className="adm-pulse-tile">
              <Icon name="message" size={16} />
              <div>
                <b>{fmtNum(lang, data?.reviews_pending ?? 0)}</b>
                <span>{pickText(lang, "نظر در انتظار", "Pending reviews", "Yorum")}</span>
              </div>
            </Link>
            <Link href="/admin/coupons" className="adm-pulse-tile">
              <Icon name="tag" size={16} />
              <div>
                <b>{fmtNum(lang, data?.coupons_active ?? 0)}</b>
                <span>{pickText(lang, "کد تخفیف فعال", "Active coupons", "Kupon")}</span>
              </div>
            </Link>
          </div>

          <div className="adm-divider" />

          <p className="adm-micro-label">
            {pickText(lang, "کالاهای با موجودی کم (≤ ۱۵)", "Low Stock Alerts (≤ 15)", "Düşük Stok")}
          </p>
          {lowStock.length ? (
            <div className="adm-low-list">
              {lowStock.map((it) => (
                <Link key={it.id} href="/admin/products" className="adm-low-row">
                  <div className="adm-rank-thumb">
                    {it.img && <img src={imgUrl(it.img, 480)} alt="" />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{pickTri(lang, it.name)}</b>
                    <small>{it.unit}</small>
                  </div>
                  <span className={`pay-pill ${it.stock_qty <= 0 ? "pay-pill--failed" : "pay-pill--pending"}`}>
                    {it.stock_qty <= 0
                      ? pickText(lang, "ناموجود", "Out", "Yok")
                      : `${fmtNum(lang, it.stock_qty)} ${pickText(lang, "عدد", "left", "adet")}`}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="adm-empty-inline" style={{ paddingBlock: 12 }}>
              {pickText(lang, "همه‌ی کالاها موجودی کافی دارند.", "All items are well stocked.", "Tüm ürünler stokta.")}
            </p>
          )}
        </section>
      </div>

      {/* 4. Full-Width Minimalist Recent Orders Table (Desktop) / Compact List (Mobile) */}
      <section className="adm-panel">
        <div className="adm-panel-head">
          <div>
            <h2>{pickText(lang, "آخرین سفارش‌ها", "Recent Orders", "Son Siparişler")}</h2>
            <p className="adm-panel-sub">{pickText(lang, "تغییر سریع وضعیت و مسیریابی مستقیم پیک", "Quick status actions & courier routing", "Hızlı sipariş takibi")}</p>
          </div>
          <Link href="/admin/orders" className="adm-text-link">
            {pickText(lang, "مشاهده همه‌ی سفارش‌ها ←", "View all orders →", "Tümü")}
          </Link>
        </div>

        {recentOrders.length ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{pickText(lang, "کد", "Code", "Kod")}</th>
                  <th>{pickText(lang, "مشتری", "Customer", "Müşteri")}</th>
                  <th>{pickText(lang, "پرداخت", "Payment", "Ödeme")}</th>
                  <th>{pickText(lang, "وضعیت", "Status", "Durum")}</th>
                  <th>{pickText(lang, "مبلغ", "Total", "Tutar")}</th>
                  <th>{pickText(lang, "عملیات", "Actions", "İşlem")}</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => {
                  const act = NEXT_MAP[o.status];
                  const gmap = googleMapsNavUrl(o.address);
                  return (
                    <tr key={o.id}>
                      <td>
                        <b className="adm-tbl-code" dir="ltr">{o.code}</b>
                        <small className="adm-tbl-sub">{fmtDate(lang, o.placed)}</small>
                      </td>
                      <td>
                        <b>{o.customer_name}</b>
                        <small className="adm-tbl-sub" dir="ltr">{o.customer_phone}</small>
                      </td>
                      <td>
                        <span className={`pay-pill pay-pill--${o.payment_status === "paid" ? "paid" : "pending"}`}>
                          {o.payment_status === "paid"
                            ? pickText(lang, "آنلاین · پرداخت‌شده", "Paid", "Ödendi")
                            : o.payment_method === "cod"
                              ? pickText(lang, "درب منزل", "COD", "Kapıda")
                              : pickText(lang, "در انتظار", "Unpaid", "Bekliyor")}
                        </span>
                      </td>
                      <td>
                        <span className={`tadm-pill tadm-pill--${o.status}`}>{o.status}</span>
                      </td>
                      <td>
                        <b className="adm-tbl-amt">{fmtToman(lang, o.total)}</b>
                      </td>
                      <td>
                        <div className="adm-tbl-acts">
                          {gmap && (
                            <a href={gmap} target="_blank" rel="noopener noreferrer" className="adm-btn adm-btn--line adm-btn--xs" title="Google Maps">
                              <Icon name="pin" size={13} />
                            </a>
                          )}
                          {act && (
                            <button type="button" className="adm-btn adm-btn--primary adm-btn--xs" onClick={() => advance(o.id, o.code, act.next)}>
                              {pickText(lang, act.fa, act.en, act.en)}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="adm-empty-inline">
            {pickText(lang, "هنوز سفارشی ثبت نشده است.", "No orders placed yet.", "Henüz sipariş yok.")}
          </p>
        )}
      </section>
    </div>
  );
}
