"use client";

import { useCallback, useEffect, useState } from "react";
import { adminTrafficApi, type AdminTrafficDTO } from "@/lib/api";
import { fmtNum, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { NojavanSig } from "@/components/NojavanSig";

function prettyRoute(route: string, lang: "fa" | "en" | "tr"): { label: string; tag: string } {
  if (route === "home") return { label: pickText(lang, "صفحه اصلی", "Home", "Ana sayfa"), tag: "/" };
  if (route === "shop") return { label: pickText(lang, "فروشگاه", "Shop", "Mağaza"), tag: "/shop" };
  if (route === "bag") return { label: pickText(lang, "سبد خرید", "Bag", "Sepet"), tag: "/bag" };
  if (route === "orders") return { label: pickText(lang, "سفارش‌ها", "Orders", "Siparişler"), tag: "/orders" };
  if (route === "profile") return { label: pickText(lang, "پروفایل", "Profile", "Profil"), tag: "/profile" };
  if (route === "saved") return { label: pickText(lang, "ذخیره‌شده‌ها", "Saved", "Kaydedilenler"), tag: "/saved" };
  if (route === "auth") return { label: pickText(lang, "ورود و ثبت‌نام", "Auth", "Hesap"), tag: "/auth" };
  if (route === "about") return { label: pickText(lang, "درباره‌ی ما", "About", "Hakkımızda"), tag: "/about" };
  if (route === "contact") return { label: pickText(lang, "شعبه‌ها و تماس", "Contact", "İletişim"), tag: "/contact" };
  if (route === "terms") return { label: pickText(lang, "قوانین", "Terms", "Koşullar"), tag: "/terms" };
  if (route.startsWith("p:")) {
    const slug = route.slice(2);
    return { label: `${pickText(lang, "محصول", "Piece", "Ürün")} — ${slug}`, tag: `/p/${slug}` };
  }
  if (route.startsWith("c:")) {
    const slug = route.slice(2);
    return { label: `${pickText(lang, "کالکشن", "Collection", "Koleksiyon")} — ${slug}`, tag: `/c/${slug}` };
  }
  return { label: route, tag: `/${route}` };
}

export default function AdminTrafficPage() {
  const { lang } = useTiffany();
  const [data, setData] = useState<AdminTrafficDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeBar, setActiveBar] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await adminTrafficApi());
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const days = data?.days ?? [];
  const routes = data?.routes ?? [];
  const devices = data?.devices ?? [];
  const maxDay = Math.max(1, ...days.map((d) => d.hits));
  const peakHits = data?.peak_day?.hits ?? 0;

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">{pickText(lang, "آمار ناشناس بدون کوکی", "Privacy-first analytics", "Gizlilik odaklı analiz")}</p>
          <h1>{pickText(lang, "بازدید سایت", "Traffic & Analytics", "Site Trafiği")}</h1>
        </div>
        <div className="tadm-acts">
          <button type="button" className="btn btn-line btn-s" onClick={load} disabled={loading}>
            <Icon name="refresh" size={16} />
            <span>{loading ? "…" : pickText(lang, "بروزرسانی", "Refresh", "Yenile")}</span>
          </button>
        </div>
      </header>

      {/* 4 KPI Summary Cards */}
      <section className="tadm-kpis">
        <div className="tadm-kpi">
          <div className="tadm-kpi-top">
            <span className="eyebrow">{pickText(lang, "کل بازدیدها", "Total views", "Toplam görüntüleme")}</span>
            <Icon name="chart" size={17} />
          </div>
          <strong className="tadm-kpi-num">{fmtNum(lang, data?.total_hits ?? 0)}</strong>
          <span className="tadm-kpi-sub">{pickText(lang, "از شروع فعالیت", "All time", "Tüm zamanlar")}</span>
        </div>

        <div className="tadm-kpi">
          <div className="tadm-kpi-top">
            <span className="eyebrow">{pickText(lang, "بازدید امروز", "Today", "Bugün")}</span>
            <Icon name="sparkle" size={17} />
          </div>
          <strong className="tadm-kpi-num">{fmtNum(lang, data?.today_hits ?? 0)}</strong>
          <span className="tadm-kpi-sub">{pickText(lang, "ثبت لحظه‌ای", "Live today", "Canlı")}</span>
        </div>

        <div className="tadm-kpi">
          <div className="tadm-kpi-top">
            <span className="eyebrow">{pickText(lang, "۷ روز اخیر", "Last 7 days", "Son 7 gün")}</span>
            <Icon name="clock" size={17} />
          </div>
          <strong className="tadm-kpi-num">{fmtNum(lang, data?.last_7_hits ?? 0)}</strong>
          <span className="tadm-kpi-sub">
            {pickText(lang, "میانگین روزانه:", "Daily avg:", "Günlük ort:")} {fmtNum(lang, data?.avg_daily ?? 0)}
          </span>
        </div>

        <div className="tadm-kpi">
          <div className="tadm-kpi-top">
            <span className="eyebrow">{pickText(lang, "بیشترین روز", "Peak day", "En yoğun gün")}</span>
            <Icon name="arrow" size={17} />
          </div>
          <strong className="tadm-kpi-num">{fmtNum(lang, peakHits)}</strong>
          <span className="tadm-kpi-sub" dir="ltr">
            {peakHits > 0 && data?.peak_day?.day ? data.peak_day.day : "—"}
          </span>
        </div>
      </section>

      {/* Full-width 14-day Trend Chart */}
      <section className="tadm-card tadm-chart-panel">
        <div className="tadm-panel-head">
          <div>
            <p className="eyebrow">{pickText(lang, "روند روزانه", "Daily trend", "Günlük eğilim")}</p>
            <h2 className="tadm-panel-title">{pickText(lang, "۱۴ روز اخیر", "Last 14 days", "Son 14 gün")}</h2>
          </div>
          <span className="tadm-pill">
            {activeBar !== null && days[activeBar]
              ? `${days[activeBar].day} · ${fmtNum(lang, days[activeBar].hits)}`
              : `${pickText(lang, "سقف:", "Max:", "Maks:")} ${fmtNum(lang, maxDay)}`}
          </span>
        </div>

        <div className="trf-chart" dir="ltr">
          <div className="trf-gridlines" aria-hidden="true">
            <span data-label={fmtNum(lang, maxDay)} />
            <span data-label={fmtNum(lang, Math.round(maxDay / 2))} />
            <span data-label="0" />
          </div>
          <div className="trf-cols">
            {days.map((d, idx) => {
              const pct = d.hits > 0 ? Math.max(6, Math.round((d.hits / maxDay) * 100)) : 2;
              const isPeak = peakHits > 0 && d.hits === peakHits;
              const isActive = activeBar === idx;
              return (
                <button
                  key={d.day}
                  type="button"
                  className={`trf-col${isPeak ? " is-peak" : ""}${isActive ? " is-active" : ""}${d.hits === 0 ? " is-zero" : ""}`}
                  onMouseEnter={() => setActiveBar(idx)}
                  onMouseLeave={() => setActiveBar(null)}
                  onFocus={() => setActiveBar(idx)}
                  onBlur={() => setActiveBar(null)}
                  aria-label={`${d.day}: ${d.hits}`}
                >
                  <span className="trf-val">{d.hits > 0 ? fmtNum(lang, d.hits) : ""}</span>
                  <span className="trf-bar-wrap">
                    <span className="trf-bar-fill" style={{ height: `${pct}%` }} />
                  </span>
                  <span className="trf-day">{d.day.slice(5)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom 2-column Breakdown: Top Pages + Devices */}
      <div className="tadm-grid tadm-section">
        <section className="tadm-card">
          <div className="tadm-panel-head">
            <div>
              <p className="eyebrow">{pickText(lang, "صفحه‌ها", "Pages", "Sayfalar")}</p>
              <h2 className="tadm-panel-title">{pickText(lang, "پربازدیدترین مسیرها", "Top routes", "Popüler sayfalar")}</h2>
            </div>
            <span className="tiny">{fmtNum(lang, routes.length)}</span>
          </div>

          {routes.length ? (
            <ul className="trf-bars-list">
              {routes.map((r) => {
                const info = prettyRoute(r.route, lang);
                return (
                  <li key={r.route} className="trf-hbar">
                    <div className="trf-hbar-top">
                      <span className="trf-hbar-label">
                        <b>{info.label}</b>
                        <small dir="ltr">{info.tag}</small>
                      </span>
                      <span className="trf-hbar-val">
                        <b>{fmtNum(lang, r.hits)}</b>
                        <small>{fmtNum(lang, r.share)}%</small>
                      </span>
                    </div>
                    <div className="trf-hbar-track">
                      <span className="trf-hbar-fill" style={{ width: `${Math.max(4, r.share)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="tadm-empty tadm-empty--compact">
              <p className="tiny">{pickText(lang, "هنوز بازدیدی ثبت نشده.", "No page views yet.", "Henüz ziyaret yok.")}</p>
            </div>
          )}
        </section>

        <section className="tadm-card">
          <div className="tadm-panel-head">
            <div>
              <p className="eyebrow">{pickText(lang, "پلتفرم", "Platforms", "Cihazlar")}</p>
              <h2 className="tadm-panel-title">{pickText(lang, "دستگاه‌ها و سیستم‌عامل", "Devices & OS", "Cihaz dağılımı")}</h2>
            </div>
            <span className="tiny">{fmtNum(lang, devices.length)}</span>
          </div>

          {devices.length ? (
            <ul className="trf-bars-list">
              {devices.map((dev) => (
                <li key={dev.device} className="trf-hbar">
                  <div className="trf-hbar-top">
                    <span className="trf-hbar-label">
                      <b dir="ltr">{dev.device}</b>
                    </span>
                    <span className="trf-hbar-val">
                      <b>{fmtNum(lang, dev.hits)}</b>
                      <small>{fmtNum(lang, dev.share)}%</small>
                    </span>
                  </div>
                  <div className="trf-hbar-track">
                    <span className="trf-hbar-fill trf-hbar-fill--soft" style={{ width: `${Math.max(4, dev.share)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="tadm-empty tadm-empty--compact">
              <p className="tiny">{pickText(lang, "هنوز داده دستگاهی ثبت نشده.", "No device data yet.", "Cihaz verisi yok.")}</p>
            </div>
          )}
        </section>
      </div>

      <footer className="tadm-foot">
        <NojavanSig />
      </footer>
    </div>
  );
}
