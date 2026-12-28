"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { fmtToman, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";

function SandboxInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { lang, settings } = useTiffany();

  const session = sp.get("session") || "";
  const order = sp.get("order") || "";
  const authority = sp.get("authority") || "";
  const amount = Number(sp.get("amount") || 0);

  const finish = (ok: boolean) => {
    const qs = new URLSearchParams({
      Authority: authority,
      Status: ok ? "OK" : "NOK",
    });
    if (session) qs.set("session", session);
    if (order) qs.set("order", order);
    router.replace(`/payment/callback?${qs.toString()}`);
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="zp-sandbox-head">
          <span className="tadm-pill">ZarinPal Sandbox</span>
          <Icon name="lock" size={18} />
        </div>
        <h1 className="serif" style={{ fontSize: 25, marginTop: 12 }}>
          {pickText(lang, "درگاه آزمایشی زرین‌پال", "ZarinPal Sandbox Gateway", "ZarinPal Test Ödeme")}
        </h1>
        <p className="tiny" style={{ marginTop: 6 }}>
          {pickText(
            lang,
            "این صفحه شبیه‌ساز محلی سندباکس زرین‌پال است (در صورت عدم دسترسی مستقیم سرور به sandbox.zarinpal.com فعال می‌شود).",
            "Local ZarinPal Sandbox simulator (active automatically when sandbox.zarinpal.com is unreachable).",
            "Yerel ZarinPal Sandbox simülatörü."
          )}
        </p>

        <div className="receipt-rows" style={{ marginTop: 18 }}>
          <div className="trow">
            <span>{pickText(lang, "پذیرنده", "Merchant", "Mağaza")}</span>
            <b dir="ltr">{settings.brand_full}</b>
          </div>
          <div className="trow">
            <span>{pickText(lang, "شناسه پرداخت", "Reference", "Referans")}</span>
            <b dir="ltr">{order || session}</b>
          </div>
          <div className="trow big">
            <span>{pickText(lang, "مبلغ قابل پرداخت", "Amount", "Tutar")}</span>
            <b>{fmtToman(lang, amount)}</b>
          </div>
        </div>

        <div style={{ display: "grid", gap: 10, marginTop: 22 }}>
          <button type="button" className="btn btn-ink btn-block" onClick={() => finish(true)}>
            <Icon name="check" size={17} />
            <span>{pickText(lang, "تأیید و پرداخت موفق", "Simulate Successful Payment", "Başarılı Ödeme")}</span>
          </button>
          <button type="button" className="btn btn-line btn-block" onClick={() => finish(false)}>
            <Icon name="close" size={17} />
            <span>{pickText(lang, "انصراف از پرداخت", "Cancel Payment", "İptal Et")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LocalSandboxPage() {
  return (
    <Suspense fallback={<div className="auth-wrap" />}>
      <SandboxInner />
    </Suspense>
  );
}
