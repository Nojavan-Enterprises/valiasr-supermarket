"use client";

import { useState } from "react";
import type { RevenuePointDTO } from "@/lib/api";
import { fmtNum, fmtToman, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";

function fmtCompact(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(val >= 10_000_000 ? 0 : 1)}M`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}K`;
  return String(val);
}

export function AdminRevenueChart({
  series,
  days,
  onDaysChange,
}: {
  series: RevenuePointDTO[];
  days: number;
  onDaysChange: (d: number) => void;
}) {
  const { lang } = useTiffany();
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const pts = series.length
    ? series
    : Array.from({ length: days }, (_, i) => ({
        day: "",
        label: String(i + 1),
        revenue: 0,
        orders: 0,
        online: 0,
        cod: 0,
      }));

  const vals = pts.map((p) => (metric === "revenue" ? p.revenue : p.orders));
  const rawMax = Math.max(0, ...vals);
  const maxVal = rawMax > 0 ? rawMax * 1.12 : metric === "revenue" ? 100000 : 10;
  const hasAnyData = rawMax > 0;

  const W = 720;
  const H = 228;
  const padL = 44;
  const padR = 14;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const count = pts.length;
  const stepX = count > 1 ? plotW / (count - 1) : plotW;

  const coords = pts.map((p, i) => {
    const v = metric === "revenue" ? p.revenue : p.orders;
    const x = padL + (count > 1 ? i * stepX : plotW / 2);
    const y = padT + plotH - (v / maxVal) * plotH;
    return { x, y, v, p };
  });

  // Smooth monotone-like SVG curve path
  const linePath = coords.reduce((acc, c, i) => {
    if (i === 0) return `M ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
    const prev = coords[i - 1];
    const cx = ((prev.x + c.x) / 2).toFixed(1);
    return `${acc} C ${cx} ${prev.y.toFixed(1)}, ${cx} ${c.y.toFixed(1)}, ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
  }, "");

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const active = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : null;
  const yTicks = [1, 0.5, 0];
  const xLabelEvery = count <= 7 ? 1 : count <= 14 ? 2 : 5;

  const periodTotal = pts.reduce((sum, p) => sum + (metric === "revenue" ? p.revenue : p.orders), 0);

  return (
    <section className="adm-panel">
      <div className="adm-panel-head">
        <div>
          <div className="adm-panel-title-row">
            <h2>{metric === "revenue" ? pickText(lang, "نمودار درآمد", "Revenue Trend", "Gelir Grafiği") : pickText(lang, "نمودار سفارش‌ها", "Orders Trend", "Sipariş Grafiği")}</h2>
            <span className="adm-subtle-badge">
              {metric === "revenue"
                ? fmtToman(lang, periodTotal)
                : `${fmtNum(lang, periodTotal)} ${pickText(lang, "سفارش", "orders", "sipariş")}`}
            </span>
          </div>
          <p className="adm-panel-sub">
            {active
              ? `${active.p.day} · ${fmtToman(lang, active.p.revenue)} (${fmtNum(lang, active.p.orders)} ${pickText(lang, "سفارش", "orders", "sipariş")})`
              : pickText(lang, `عملکرد روزانه در ${fmtNum(lang, days)} روز گذشته`, `Daily performance over last ${days} days`, `Son ${days} gün`)}
          </p>
        </div>

        <div className="adm-chart-ctrls">
          <div className="adm-mini-seg">
            <button type="button" className={metric === "revenue" ? "on" : undefined} onClick={() => setMetric("revenue")}>
              {pickText(lang, "درآمد", "Revenue", "Gelir")}
            </button>
            <button type="button" className={metric === "orders" ? "on" : undefined} onClick={() => setMetric("orders")}>
              {pickText(lang, "سفارش", "Orders", "Sipariş")}
            </button>
          </div>
          <div className="adm-mini-seg">
            {[7, 14, 30].map((d) => (
              <button key={d} type="button" className={days === d ? "on" : undefined} onClick={() => onDaysChange(d)}>
                {fmtNum(lang, d)}{pickText(lang, "ر", "d", "g")}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="adm-svg-wrap" dir="ltr" onMouseLeave={() => setHoverIdx(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="adm-svg" role="img" aria-label="Revenue chart">
          <defs>
            <linearGradient id="valRevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--val-brand)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--val-brand)" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal dashed gridlines + Y labels */}
          {yTicks.map((t) => {
            const y = padT + plotH * (1 - t);
            const labelVal = Math.round(rawMax * t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} className="adm-grid-line" />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" className="adm-axis-txt">
                  {t === 0 ? "0" : hasAnyData ? fmtCompact(labelVal) : ""}
                </text>
              </g>
            );
          })}

          {/* Area & Line */}
          {coords.length > 0 && (
            <>
              <path d={areaPath} fill="url(#valRevGrad)" />
              <path d={linePath} fill="none" stroke="var(--val-brand)" strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}

          {/* Hover vertical hairline + active dot */}
          {active && (
            <g>
              <line x1={active.x} y1={padT} x2={active.x} y2={padT + plotH} className="adm-hover-line" />
              <circle cx={active.x} cy={active.y} r="5.5" fill="var(--paper)" stroke="var(--val-brand)" strokeWidth="2.5" />
            </g>
          )}

          {/* Subtle dots for non-zero days */}
          {coords.map((c, idx) =>
            c.v > 0 && hoverIdx !== idx && count <= 14 ? (
              <circle key={idx} cx={c.x} cy={c.y} r="3" fill="var(--val-brand)" />
            ) : null
          )}

          {/* X-axis labels */}
          {coords.map((c, idx) =>
            idx % xLabelEvery === 0 || idx === count - 1 ? (
              <text key={idx} x={c.x} y={H - 8} textAnchor="middle" className="adm-axis-txt">
                {c.p.label}
              </text>
            ) : null
          )}

          {/* Invisible hit columns for smooth hover & mobile tap */}
          {coords.map((c, idx) => {
            const colW = Math.max(14, plotW / Math.max(1, count));
            return (
              <rect
                key={`hit-${idx}`}
                x={c.x - colW / 2}
                y={padT}
                width={colW}
                height={plotH}
                fill="transparent"
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(hoverIdx === idx ? null : idx)}
              />
            );
          })}
        </svg>

        {!hasAnyData && (
          <div className="adm-chart-empty-note">
            <span>
              {pickText(
                lang,
                "هنوز فروشی در این بازه ثبت نشده — با ثبت اولین سفارش، نمودار زنده رسم می‌شود.",
                "No sales in this period yet — chart updates live as orders come in.",
                "Bu dönemde satış yok."
              )}
            </span>
          </div>
        )}

        {active && (
          <div
            className="adm-tooltip"
            style={{
              left: `${Math.min(82, Math.max(18, (active.x / W) * 100))}%`,
            }}
          >
            <b dir="ltr">{active.p.day}</b>
            <div className="adm-tooltip-row">
              <span>{pickText(lang, "کل درآمد", "Revenue", "Gelir")}</span>
              <b>{fmtToman(lang, active.p.revenue)}</b>
            </div>
            <div className="adm-tooltip-row">
              <span>{pickText(lang, "سفارش‌ها", "Orders", "Sipariş")}</span>
              <b>{fmtNum(lang, active.p.orders)}</b>
            </div>
            {(active.p.online > 0 || active.p.cod > 0) && (
              <div className="adm-tooltip-split">
                <span>{pickText(lang, "آنلاین", "Online", "Online")}: {fmtCompact(active.p.online)}</span>
                <span>{pickText(lang, "درب منزل", "COD", "Kapıda")}: {fmtCompact(active.p.cod)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function PaymentDonut({
  onlineRevenue,
  codRevenue,
  onlineCount,
  codCount,
}: {
  onlineRevenue: number;
  codRevenue: number;
  onlineCount: number;
  codCount: number;
}) {
  const { lang } = useTiffany();
  const totalRev = onlineRevenue + codRevenue;
  const totalCnt = onlineCount + codCount;
  const onlinePct = totalRev > 0 ? Math.round((onlineRevenue / totalRev) * 100) : 0;
  const codPct = totalRev > 0 ? 100 - onlinePct : 0;

  const r = 42;
  const circ = 2 * Math.PI * r;
  const onlineDash = (onlinePct / 100) * circ;
  const codDash = (codPct / 100) * circ;

  return (
    <div className="adm-donut-wrap">
      <div className="adm-donut-svg-box">
        <svg viewBox="0 0 108 108" className="adm-donut-svg">
          <circle cx="54" cy="54" r={r} fill="none" stroke="var(--paper-3)" strokeWidth="11" />
          {totalRev > 0 && (
            <>
              <circle
                cx="54"
                cy="54"
                r={r}
                fill="none"
                stroke="var(--val-brand)"
                strokeWidth="11"
                strokeDasharray={`${onlineDash} ${circ}`}
                strokeLinecap="round"
                transform="rotate(-90 54 54)"
              />
              <circle
                cx="54"
                cy="54"
                r={r}
                fill="none"
                stroke="var(--val-orange)"
                strokeWidth="11"
                strokeDasharray={`${codDash} ${circ}`}
                strokeDashoffset={-onlineDash}
                strokeLinecap="round"
                transform="rotate(-90 54 54)"
              />
            </>
          )}
        </svg>
        <div className="adm-donut-center">
          <b>{fmtNum(lang, totalCnt)}</b>
          <span>{pickText(lang, "سفارش", "orders", "sipariş")}</span>
        </div>
      </div>

      <div className="adm-donut-legend">
        <div className="adm-leg-item">
          <span className="adm-leg-dot" style={{ background: "var(--val-brand)" }} />
          <div>
            <div className="adm-leg-top">
              <b>{pickText(lang, "پرداخت آنلاین (زرین‌پال)", "Online (ZarinPal)", "Online")}</b>
              <span dir="ltr">{fmtNum(lang, onlinePct)}%</span>
            </div>
            <small>{fmtToman(lang, onlineRevenue)} · {fmtNum(lang, onlineCount)} {pickText(lang, "سفارش", "ord", "adet")}</small>
          </div>
        </div>

        <div className="adm-leg-item">
          <span className="adm-leg-dot" style={{ background: "var(--val-orange)" }} />
          <div>
            <div className="adm-leg-top">
              <b>{pickText(lang, "پرداخت درب منزل (COD)", "Pay at Door (COD)", "Kapıda")}</b>
              <span dir="ltr">{fmtNum(lang, codPct)}%</span>
            </div>
            <small>{fmtToman(lang, codRevenue)} · {fmtNum(lang, codCount)} {pickText(lang, "سفارش", "ord", "adet")}</small>
          </div>
        </div>
      </div>
    </div>
  );
}
