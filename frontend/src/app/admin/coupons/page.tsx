"use client";

import { useCallback, useEffect, useState } from "react";
import {
  adminCouponsApi,
  adminDeleteCouponApi,
  adminToggleCouponApi,
  adminUpsertCouponApi,
} from "@/lib/api";
import { fmtNum, fmtToman, pickText } from "@/lib/i18n";
import type { CouponDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { CustomSelect } from "@/components/CustomSelect";
import { Icon } from "@/components/Icon";

export default function AdminCouponsPage() {
  const { lang, openSheet, closeSheet, toast } = useTiffany();
  const [coupons, setCoupons] = useState<CouponDTO[]>([]);

  const load = useCallback(async () => {
    try {
      setCoupons(await adminCouponsApi());
    } catch {}
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (existing: CouponDTO | null) => {
    const CouponForm = () => {
      const [code, setCode] = useState(existing?.code ?? "");
      const [kind, setKind] = useState<"percent" | "fixed">(existing?.kind ?? "percent");
      const [value, setValue] = useState(String(existing?.value ?? 10));
      const [minOrder, setMinOrder] = useState(String(existing?.min_order ?? 0));
      const [maxDiscount, setMaxDiscount] = useState(String(existing?.max_discount ?? 0));
      const [usageLimit, setUsageLimit] = useState(String(existing?.usage_limit ?? 0));
      const [saving, setSaving] = useState(false);

      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!code.trim() || saving) return;
            setSaving(true);
            try {
              await adminUpsertCouponApi({
                id: existing?.id,
                code: code.trim().toUpperCase(),
                kind,
                value: Math.max(1, Number(value.replace(/\D/g, "")) || 10),
                min_order: Math.max(0, Number(minOrder.replace(/\D/g, "")) || 0),
                max_discount: Math.max(0, Number(maxDiscount.replace(/\D/g, "")) || 0),
                usage_limit: Math.max(0, Number(usageLimit.replace(/\D/g, "")) || 0),
                active: existing?.active ?? true,
              });
              closeSheet();
              toast(pickText(lang, "کد تخفیف ذخیره شد", "Coupon saved", "Kaydedildi"));
              load();
            } catch (err) {
              toast(err instanceof Error ? err.message : "Failed");
            } finally {
              setSaving(false);
            }
          }}
        >
          <h2>{existing ? pickText(lang, "ویرایش کد تخفیف", "Edit coupon", "Düzenle") : pickText(lang, "کد تخفیف جدید", "New coupon", "Yeni kupon")}</h2>
          <div className="field" style={{ marginTop: 14 }}>
            <label>{pickText(lang, "کد (لاتین)", "Code", "Kod")}</label>
            <input dir="ltr" value={code} required placeholder="SUMMER15" onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </div>
          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "نوع تخفیف", "Type", "Tür")}</label>
              <CustomSelect
                value={kind}
                onChange={(v) => setKind(v as "percent" | "fixed")}
                options={[
                  { value: "percent", label: pickText(lang, "درصدی (%)", "Percent (%)", "Yüzde (%)") },
                  { value: "fixed", label: pickText(lang, "مبلغ ثابت (تومان)", "Fixed amount", "Sabit tutar") },
                ]}
              />
            </div>
            <div className="field">
              <label>{pickText(lang, "مقدار", "Value", "Değer")}</label>
              <input dir="ltr" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "حداقل خرید (تومان)", "Min order", "Min sipariş")}</label>
              <input dir="ltr" inputMode="numeric" value={minOrder} onChange={(e) => setMinOrder(e.target.value.replace(/\D/g, ""))} />
            </div>
            <div className="field">
              <label>{pickText(lang, "سقف تخفیف (۰ = نامحدود)", "Max discount", "Maks indirim")}</label>
              <input dir="ltr" inputMode="numeric" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value.replace(/\D/g, ""))} />
            </div>
          </div>
          <div className="field">
            <label>{pickText(lang, "سقف تعداد استفاده (۰ = نامحدود)", "Usage limit (0 = unlimited)", "Kullanım limiti")}</label>
            <input dir="ltr" inputMode="numeric" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value.replace(/\D/g, ""))} />
          </div>
          <button type="submit" className="btn btn-val-primary btn-block" disabled={saving} style={{ marginTop: 12 }}>
            {saving ? "…" : pickText(lang, "ذخیره کد تخفیف", "Save coupon", "Kaydet")}
          </button>
        </form>
      );
    };
    openSheet({ label: "Coupon", content: <CouponForm /> });
  };

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">{pickText(lang, "کمپین و فروش", "Promotions", "Kampanyalar")}</p>
          <h1>{pickText(lang, "کدهای تخفیف", "Coupons", "Kuponlar")}</h1>
        </div>
        <button type="button" className="btn btn-val-primary btn-s" onClick={() => openEditor(null)}>
          <Icon name="plus" size={16} />
          <span>{pickText(lang, "کد جدید", "New coupon", "Yeni kupon")}</span>
        </button>
      </header>

      {coupons.length ? (
        <div className="tadm-plist">
          {coupons.map((c) => (
            <div key={c.id} className="tadm-row" style={{ opacity: c.active ? 1 : 0.55 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <b dir="ltr" style={{ fontSize: 16, letterSpacing: ".06em" }}>{c.code}</b>
                  <span className="tadm-pill">
                    {c.kind === "percent" ? `${fmtNum(lang, c.value)}%` : fmtToman(lang, c.value)}
                  </span>
                </div>
                <p className="tiny" style={{ marginTop: 4 }}>
                  {pickText(lang, "استفاده‌شده:", "Used:", "Kullanım:")} {fmtNum(lang, c.used_count)}
                  {c.usage_limit > 0 ? ` / ${fmtNum(lang, c.usage_limit)}` : " / ∞"}
                  {c.min_order > 0 ? ` · min ${fmtToman(lang, c.min_order)}` : ""}
                  {c.max_discount > 0 ? ` · max ${fmtToman(lang, c.max_discount)}` : ""}
                </p>
              </div>
              <div className="tadm-acts" style={{ alignItems: "center" }}>
                <button
                  type="button"
                  className={`tadm-switch${c.active ? " on" : ""}`}
                  role="switch"
                  aria-checked={c.active}
                  onClick={async () => {
                    await adminToggleCouponApi(c.id);
                    load();
                  }}
                >
                  <span />
                </button>
                <button type="button" className="tadm-iconbtn" onClick={() => openEditor(c)}>
                  <Icon name="pencil" size={15} />
                </button>
                <button
                  type="button"
                  className="tadm-iconbtn"
                  onClick={async () => {
                    await adminDeleteCouponApi(c.id);
                    toast(pickText(lang, "حذف شد", "Deleted", "Silindi"));
                    load();
                  }}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="tadm-empty">
          <Icon name="tag" size={28} />
          <p className="tiny">{pickText(lang, "هنوز کد تخفیفی نساختی.", "No coupons yet.", "Henüz kupon yok.")}</p>
        </div>
      )}
    </div>
  );
}
