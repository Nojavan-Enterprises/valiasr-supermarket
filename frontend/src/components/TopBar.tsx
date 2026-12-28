"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, theme, setTheme } = useTiffany();
  const [q, setQ] = useState("");

  const isHome = pathname === "/";
  const isMainTab = ["/", "/shop", "/bag", "/orders", "/profile"].includes(pathname);

  let title = "";
  if (pathname === "/shop") title = pickText(lang, "فروشگاه", "Shop", "Mağaza");
  else if (pathname === "/bag") title = pickText(lang, "سبد خرید", "Cart", "Sepet");
  else if (pathname === "/orders") title = pickText(lang, "سفارش‌ها", "Orders", "Siparişler");
  else if (pathname === "/profile") title = pickText(lang, "حساب کاربری", "Account", "Profil");
  else if (pathname === "/saved") title = pickText(lang, "علاقه‌مندی‌ها", "Saved", "Kaydedilenler");
  else if (pathname === "/auth") title = pickText(lang, "ورود / ثبت‌نام", "Sign in", "Giriş");
  else if (pathname.startsWith("/tickets")) title = pickText(lang, "پشتیبانی", "Support", "Destek");
  else if (pathname.startsWith("/payment")) title = pickText(lang, "پرداخت آنلاین", "Payment", "Ödeme");
  else if (pathname === "/about") title = pickText(lang, "درباره ما", "About", "Hakkımızda");
  else if (pathname === "/contact") title = pickText(lang, "شعبه‌ها", "Branches", "Şubeler");
  else if (pathname === "/terms") title = pickText(lang, "قوانین", "Terms", "Koşullar");

  const handleMobileSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const t = q.trim();
    router.push(t ? `/shop?q=${encodeURIComponent(t)}` : "/shop");
  };

  return (
    <div className="mob-header-wrap">
      <header className="mob-top">
        {!isMainTab ? (
          <button
            type="button"
            className="mob-ico"
            aria-label={pickText(lang, "برگشت", "Back", "Geri")}
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          >
            <Icon name="chev" size={20} cls="back-ico" />
          </button>
        ) : (
          <Link href="/" className="mob-brand" aria-label="سوپرمارکت ولیعصر">
            <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" />
            <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
          </Link>
        )}

        {!isMainTab && title && <div className="mob-title">{title}</div>}

        <div className="mob-acts">
          <Link href="/tickets" className="mob-ico" aria-label="Support">
            <Icon name="headset" size={18} />
          </Link>
          <button
            type="button"
            className="mob-ico"
            aria-label="Theme"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Icon name="contrast" size={18} />
          </button>
        </div>
      </header>

      {isHome && (
        <form className="mob-search-bar" onSubmit={handleMobileSearch}>
          <div className="mob-search-in">
            <Icon name="search" size={17} />
            <input
              type="search"
              value={q}
              placeholder={pickText(lang, "جستجو در سوپرمارکت ولیعصر…", "Search groceries…", "Ara…")}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </form>
      )}
    </div>
  );
}
