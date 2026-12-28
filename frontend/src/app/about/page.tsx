"use client";

import Link from "next/link";
import { fmtNum, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { NojavanSig } from "@/components/NojavanSig";

export default function AboutPage() {
  const { lang, settings } = useTiffany();
  return (
    <div className="dk-container" style={{ paddingBlock: "28px 56px", maxWidth: 980 }}>
      <div className="dk-panel" style={{ padding: "32px 28px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 18 }}>
          <div style={{ maxWidth: 560 }}>
            <p className="eyebrow">{pickText(lang, "درباره سوپرمارکت ولیعصر", "About Valiasr Supermarket", "Hakkımızda")}</p>
            <h1 style={{ fontSize: "clamp(26px, 5vw, 38px)", margin: "8px 0 12px" }}>
              {pickText(lang, "خرید روزانه، تازه و سریع تا درب منزل", "Fresh daily groceries, delivered fast", "Taze ve hızlı market alışverişi")}
            </h1>
            <p className="lede">
              {pickText(
                lang,
                "سوپرمارکت ولیعصر با هدف ساده‌سازی خرید روزمره خانواده‌ها، تازه‌ترین لبنیات، میوه و سبزیجات دست‌چین، نان گرم، پروتئین و خواربار را با ارسال اکسپرس زیر ۴۵ دقیقه و امکان پرداخت آنلاین امن (زرین‌پال) یا پرداخت درب منزل ارائه می‌دهد.",
                "Valiasr Supermarket brings fresh dairy, produce, bakery and household staples straight to your home in under 45 minutes with ZarinPal online checkout or Cash on Delivery.",
                "Valiasr Supermarket en taze günlük ürünleri 45 dakikada kapınıza getirir."
              )}
            </p>
          </div>
          <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" style={{ maxWidth: 240 }} />
          <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" style={{ maxWidth: 240 }} />
        </div>

        <div className="ed-metrics" style={{ marginTop: 28 }}>
          <div className="ed-metric"><b>۴۵ دقیقه</b><span>{pickText(lang, "ارسال فوری", "Express delivery", "Hızlı teslimat")}</span></div>
          <div className="ed-metric"><b>{fmtNum(lang, settings.stores.length || 2)}</b><span>{pickText(lang, "شعبه فعال", "Branches", "Şube")}</span></div>
          <div className="ed-metric"><b>۱۰۰٪</b><span>{pickText(lang, "تضمین تاریخ روز", "Fresh guarantee", "Tazelik garantisi")}</span></div>
          <div className="ed-metric"><b>۲ روش</b><span>{pickText(lang, "آنلاین و درب منزل", "Online & COD", "Online & Kapıda")}</span></div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
          <Link href="/shop" className="btn btn-val-primary">{pickText(lang, "شروع خرید", "Start shopping", "Alışverişe başla")}</Link>
          <Link href="/contact" className="btn btn-line"><Icon name="store" size={16} /><span>{pickText(lang, "شعبه‌ها و تماس", "Branches", "Şubeler")}</span></Link>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <NojavanSig />
      </div>
    </div>
  );
}
