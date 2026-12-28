"use client";

import Link from "next/link";
import { useState } from "react";
import { subscribeNewsletterApi } from "@/lib/api";
import { fmtNum, pickText, pickTri } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";
import { NojavanSig } from "./NojavanSig";

export function SiteFooter() {
  const { lang, settings, categories, toast } = useTiffany();
  const [newsContact, setNewsContact] = useState("");
  const [newsSent, setNewsSent] = useState(false);

  const mainBranch = settings.stores[0];
  const supportPhone = mainBranch?.phone || "021-88774420";
  const supportTel = mainBranch?.tel || "+982188774420";

  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="vfoot">
      <div className="dk-container">
        {/* Top Brand + Back-to-Top Row */}
        <div className="vfoot-top">
          <div className="vfoot-brand-block">
            <Link href="/" className="vfoot-logo" aria-label={settings.brand_full}>
              <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" />
              <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
            </Link>
            <div className="vfoot-support-line">
              <span>{pickText(lang, "تلفن پشتیبانی:", "Support:", "Destek:")}</span>
              <a href={`tel:${supportTel}`} dir="ltr">{supportPhone}</a>
              <span className="vfoot-sep">|</span>
              <span>{pickText(lang, `ساعت کاری همه‌روزه ${settings.open_time || "08:00"} تا ${settings.close_time || "23:30"}`, `Daily ${settings.open_time || "08:00"} – ${settings.close_time || "23:30"}`, `Her gün ${settings.open_time || "08:00"} – ${settings.close_time || "23:30"}`)}</span>
            </div>
          </div>

          <button type="button" className="vfoot-top-btn" onClick={scrollTop}>
            <span>{pickText(lang, "بازگشت به بالا", "Back to top", "Yukarı çık")}</span>
            <Icon name="chevD" size={15} cls="ico-rot" />
          </button>
        </div>

        {/* 4 Service Guarantees Strip */}
        <div className="vfoot-perks">
          <div className="vfoot-perk">
            <span className="vfoot-perk-ico"><Icon name="truck" size={20} /></span>
            <div>
              <b>{pickText(lang, "ارسال اکسپرس ۴۵ دقیقه‌ای", "45-Min Express", "45 Dk Hızlı")}</b>
              <span>{pickText(lang, "پیک اختصاصی با زنجیره سرد", "Cold-chain courier", "Soğuk zincir")}</span>
            </div>
          </div>
          <div className="vfoot-perk">
            <span className="vfoot-perk-ico"><Icon name="card" size={20} /></span>
            <div>
              <b>{pickText(lang, "پرداخت آنلاین و درب منزل", "Online & Pay at Door", "Online & Kapıda")}</b>
              <span>{pickText(lang, "درگاه زرین‌پال یا کارت‌خوان پیک", "ZarinPal or courier POS", "ZarinPal veya POS")}</span>
            </div>
          </div>
          <div className="vfoot-perk">
            <span className="vfoot-perk-ico"><Icon name="check" size={20} /></span>
            <div>
              <b>{pickText(lang, "تضمین تازگی و تاریخ روز", "Freshness Guaranteed", "Tazelik Garantisi")}</b>
              <span>{pickText(lang, "کنترل کیفیت پیش از بسته‌بندی", "Inspected before dispatch", "Kalite kontrolü")}</span>
            </div>
          </div>
          <div className="vfoot-perk">
            <span className="vfoot-perk-ico"><Icon name="headset" size={20} /></span>
            <div>
              <b>{pickText(lang, "پشتیبانی زنده و تیکت", "Live Chat & Tickets", "Canlı Destek")}</b>
              <span>{pickText(lang, "۷ روز هفته همراه شما", "7 days a week", "Haftanın 7 günü")}</span>
            </div>
          </div>
        </div>

        {/* Main 4-Column Footer Grid */}
        <div className="vfoot-grid">
          <div className="vfoot-col">
            <h3>{pickText(lang, "قفسه‌های پرطرفدار", "Popular Aisles", "Kategoriler")}</h3>
            <Link href="/shop?amazing=true">{pickText(lang, "شگفت‌انگیزهای امروز", "Amazing Deals", "Fırsatlar")}</Link>
            {categories.slice(0, 5).map((c) => (
              <Link key={c.id} href={`/shop?c=${c.id}`}>{pickTri(lang, c.name)}</Link>
            ))}
          </div>

          <div className="vfoot-col">
            <h3>{pickText(lang, "خدمات مشتریان", "Customer Care", "Müşteri Hizmetleri")}</h3>
            <Link href="/orders">{pickText(lang, "پیگیری لحظه‌ای سفارش", "Track your order", "Sipariş takibi")}</Link>
            <Link href="/tickets">{pickText(lang, "ثبت تیکت پشتیبانی", "Support tickets", "Destek talebi")}</Link>
            <Link href="/terms">{pickText(lang, "قوانین ارسال و مرجوعی", "Delivery & returns", "Koşullar")}</Link>
            <Link href="/about">{pickText(lang, "درباره سوپرمارکت ولیعصر", "About Valiasr", "Hakkımızda")}</Link>
            <Link href="/profile">{pickText(lang, "حساب کاربری و آدرس‌ها", "Account & addresses", "Hesabım")}</Link>
          </div>

          <div className="vfoot-col">
            <h3>{pickText(lang, "شعبه‌ها و ارتباط", "Branches & Contact", "Şubeler")}</h3>
            {settings.stores.slice(0, 2).map((s) => (
              <Link key={s.id} href="/contact" className="vfoot-branch-link">
                <b>{pickTri(lang, s.name)}</b>
                <span>{pickTri(lang, s.city)}</span>
              </Link>
            ))}
            <a href={`mailto:${settings.email}`} dir="ltr">{settings.email}</a>
            <a className="vfoot-social" href={settings.instagram_url} target="_blank" rel="noopener noreferrer" dir="ltr">
              <Icon name="instagram" size={16} />
              <span>@{settings.instagram}</span>
            </a>
          </div>

          <div className="vfoot-col vfoot-col--club">
            <h3>{pickText(lang, "همراه ما باشید", "Stay Updated", "Bülten")}</h3>
            <p className="tiny" style={{ lineHeight: 1.75, marginBottom: 10 }}>
              {pickText(
                lang,
                "با عضویت در باشگاه مشتریان، از شگفت‌انگیزهای روزانه و کدهای تخفیف زودتر باخبر شوید.",
                "Join our club for daily grocery offers and exclusive coupon codes.",
                "Günlük fırsatlar ve kuponlar için katılın."
              )}
            </p>
            <form
              className="vfoot-news-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newsContact.trim()) return;
                try {
                  await subscribeNewsletterApi(newsContact.trim());
                  setNewsSent(true);
                  setNewsContact("");
                  toast(pickText(lang, "عضویتت با موفقیت ثبت شد!", "Subscribed!", "Kaydedildi!"));
                } catch {}
              }}
            >
              <input
                dir="ltr"
                value={newsContact}
                disabled={newsSent}
                placeholder={newsSent ? pickText(lang, "عضویت ثبت شد ✓", "Subscribed ✓", "Kaydedildi ✓") : pickText(lang, "شماره موبایل یا ایمیل…", "Phone or email…", "Telefon veya e-posta…")}
                onChange={(e) => setNewsContact(e.target.value)}
              />
              <button type="submit" className="btn btn-val-primary btn-s" disabled={newsSent || !newsContact.trim()}>
                {pickText(lang, "ثبت", "Join", "Katıl")}
              </button>
            </form>

            {/* Trust Badges */}
            <div className="vfoot-seals">
              <div className="vfoot-seal">
                <Icon name="lock" size={16} />
                <div>
                  <b>{pickText(lang, "درگاه امن زرین‌پال", "ZarinPal Safe", "ZarinPal")}</b>
                  <span>Idempotent Checkout</span>
                </div>
              </div>
              <div className="vfoot-seal">
                <Icon name="store" size={16} />
                <div>
                  <b>{pickText(lang, "اصالت و سلامت کالا", "Quality Verified", "Kalite Onaylı")}</b>
                  <span>{pickText(lang, "تضمین تاریخ روز", "Daily fresh", "Günlük taze")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright + NOJAVAN Signature */}
        <div className="vfoot-bottom">
          <p className="vfoot-copy">
            © {fmtNum(lang, new Date().getFullYear())} {settings.brand_full} —{" "}
            {pickText(lang, "تمامی حقوق این فروشگاه محفوظ است.", "All rights reserved.", "Tüm hakları saklıdır.")}
          </p>
          <NojavanSig />
        </div>
      </div>
    </footer>
  );
}
