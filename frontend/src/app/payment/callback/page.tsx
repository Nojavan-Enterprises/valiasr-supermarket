"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { zarinpalVerifyApi, type ZarinpalVerifyResp } from "@/lib/api";
import { fmtToman, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";

function CallbackInner() {
  const sp = useSearchParams();
  const { lang, clearBag, setUserDirect, recordOrder, refreshOrders } = useTiffany();

  const session = sp.get("session") || "";
  const orderCode = sp.get("order") || "";
  const authority = sp.get("Authority") || sp.get("authority") || "";
  const status = sp.get("Status") || sp.get("status") || "NOK";

  const [state, setState] = useState<"loading" | "success" | "failed">("loading");
  const [res, setRes] = useState<ZarinpalVerifyResp | null>(null);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    if (!authority || (!session && !orderCode)) {
      setState("failed");
      return;
    }
    zarinpalVerifyApi({
      session: session || undefined,
      order_code: orderCode || undefined,
      authority,
      status,
    })
      .then((data) => {
        setRes(data);
        try { sessionStorage.removeItem("valiasr.idem.checkout"); } catch {}
        if (data.ok && data.order) {
          // Immediately wipe bag from localStorage, memory & server so paid items never reappear
          clearBag();
          if (data.user) {
            setUserDirect({ ...data.user, bag: [] });
          }
          recordOrder(data.order);
          refreshOrders();
          setState("success");
        } else {
          setState("failed");
        }
      })
      .catch(() => setState("failed"));
  }, [session, orderCode, authority, status, clearBag, setUserDirect, recordOrder, refreshOrders]);

  return (
    <div className="auth-wrap">
      <div className="auth-card receipt-card">
        {state === "loading" && (
          <div style={{ textAlign: "center", paddingBlock: 28 }}>
            <p className="eyebrow">ZarinPal Sandbox</p>
            <h1 className="serif" style={{ fontSize: 24, marginTop: 8 }}>
              {pickText(lang, "در حال تأیید تراکنش…", "Verifying payment…", "Ödeme doğrulanıyor…")}
            </h1>
            <p className="tiny" style={{ marginTop: 8 }}>
              {pickText(lang, "لطفاً چند لحظه صبر کن و صفحه رو نبند.", "Please wait a moment.", "Lütfen bekle.")}
            </p>
          </div>
        )}

        {state === "success" && res?.order && (
          <div className="form-slide">
            <div className="receipt-icon receipt-icon--ok">
              <Icon name="check" size={26} />
            </div>
            <p className="eyebrow" style={{ textAlign: "center" }}>
              {pickText(lang, "پرداخت موفق · زرین‌پال", "Payment verified · ZarinPal", "Ödeme onaylandı")}
            </p>
            <h1 className="serif" style={{ fontSize: 26, textAlign: "center", marginTop: 6 }}>
              {pickText(lang, "سفارشت با موفقیت ثبت شد", "Your order is confirmed", "Siparişin onaylandı")}
            </h1>

            <div className="receipt-rows">
              <div className="trow">
                <span>{pickText(lang, "کد سفارش", "Order code", "Sipariş kodu")}</span>
                <b dir="ltr">{res.order.code}</b>
              </div>
              {res.ref_id && (
                <div className="trow">
                  <span>{pickText(lang, "کد پیگیری بانکی", "Bank Ref ID", "Referans no")}</span>
                  <b dir="ltr">{res.ref_id}</b>
                </div>
              )}
              {res.card_pan && (
                <div className="trow">
                  <span>{pickText(lang, "شماره کارت", "Card", "Kart")}</span>
                  <b dir="ltr">{res.card_pan}</b>
                </div>
              )}
              {res.order.coupon_code && (res.order.discount ?? 0) > 0 && (
                <div className="trow" style={{ color: "var(--c-sage)" }}>
                  <span>
                    {pickText(lang, "تخفیف", "Discount", "İndirim")} (<span dir="ltr">{res.order.coupon_code}</span>)
                  </span>
                  <b style={{ color: "var(--c-sage)" }}>−{fmtToman(lang, res.order.discount ?? 0)}</b>
                </div>
              )}
              <div className="trow big">
                <span>{pickText(lang, "مبلغ پرداخت‌شده", "Amount paid", "Ödenen tutar")}</span>
                <b>{fmtToman(lang, res.order.total)}</b>
              </div>
            </div>

            <div style={{ display: "grid", gap: 10, marginTop: 22 }}>
              <Link href="/orders" className="btn btn-ink btn-block">
                {pickText(lang, "پیگیری سفارش", "View my orders", "Siparişlerimi gör")}
              </Link>
              <Link href="/shop" className="btn btn-line btn-block">
                {pickText(lang, "ادامه خرید", "Continue shopping", "Alışverişe devam et")}
              </Link>
            </div>
          </div>
        )}

        {state === "failed" && (
          <div className="form-slide">
            <div className="receipt-icon receipt-icon--fail">
              <Icon name="close" size={26} />
            </div>
            <p className="eyebrow" style={{ textAlign: "center" }}>
              {pickText(lang, "تراکنش ناتمام", "Payment incomplete", "Ödeme tamamlanmadı")}
            </p>
            <h1 className="serif" style={{ fontSize: 26, textAlign: "center", marginTop: 6 }}>
              {res?.reason === "cancelled"
                ? pickText(lang, "پرداخت لغو شد", "Payment was cancelled", "Ödeme iptal edildi")
                : pickText(lang, "پرداخت ناموفق بود", "Payment failed", "Ödeme başarısız")}
            </h1>
            <p className="tiny" style={{ textAlign: "center", marginTop: 8, lineHeight: 1.8 }}>
              {pickText(
                lang,
                "هیچ سفارشی ثبت نشد و سبد خریدت دست‌نخورده باقی مونده. می‌تونی از سبد خرید دوباره اقدام کنی.",
                "No order was created and your bag is still intact. You can try again from your bag.",
                "Sipariş oluşturulmadı ve sepetin hâlâ duruyor. Sepetinden tekrar deneyebilirsin."
              )}
            </p>

            <div style={{ display: "grid", gap: 10, marginTop: 24 }}>
              <Link href="/bag" className="btn btn-ink btn-block">
                {pickText(lang, "برگشت به سبد خرید", "Back to bag", "Sepete dön")}
              </Link>
              <Link href="/shop" className="btn btn-line btn-block">
                {pickText(lang, "بازگشت به فروشگاه", "Back to shop", "Mağazaya dön")}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<div className="auth-wrap" />}>
      <CallbackInner />
    </Suspense>
  );
}
