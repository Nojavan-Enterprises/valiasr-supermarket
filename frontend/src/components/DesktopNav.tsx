"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { imgUrl } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

export function DesktopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    lang,
    theme,
    setTheme,
    settings,
    categories,
    products,
    user,
    bagCount,
    stories,
    openLooks,
  } = useTiffany();

  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchFocused(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchFocused(false);
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const q = query.trim().toLowerCase();
  const liveMatches = q.length >= 1
    ? products
        .filter((p) => `${p.name.fa} ${p.name.en} ${p.brand || ""} ${p.unit || ""}`.toLowerCase().includes(q))
        .slice(0, 6)
    : [];

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    const trimmed = query.trim();
    router.push(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
  };

  return (
    <header className="dk-header">
      {settings.announcement_enabled && pickTri(lang, settings.announcement_text) && (
        <div className="dk-announce">
          <div className="dk-container dk-announce-in">
            <span>{pickTri(lang, settings.announcement_text)}</span>
          </div>
        </div>
      )}

      {/* Row 1: Clean Minimal Digikala Header */}
      <div className="dk-main-row">
        <div className="dk-container dk-main-in">
          <Link href="/" className="dk-logo" aria-label={settings.brand_full}>
            <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" />
            <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
          </Link>

          {/* Search bar */}
          <div ref={searchRef} className="dk-search-wrap">
            <form className={`dk-search${searchFocused ? " is-focus" : ""}`} onSubmit={submitSearch}>
              <Icon name="search" size={18} />
              <input
                type="search"
                value={query}
                onFocus={() => setSearchFocused(true)}
                placeholder={pickText(
                  lang,
                  "جستجو در سوپرمارکت ولیعصر (لبنیات، میوه، نان، روغن…)",
                  "Search Valiasr Supermarket…",
                  "Ürün ara…"
                )}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button type="button" className="dk-search-clear" onClick={() => setQuery("")} aria-label="Clear">
                  <Icon name="close" size={14} />
                </button>
              )}
            </form>

            {searchFocused && q.length > 0 && (
              <div className="dk-search-drop">
                {liveMatches.length ? (
                  <>
                    {liveMatches.map((p) => (
                      <Link
                        key={p.id}
                        href={`/p/${p.id}`}
                        className="dk-search-item"
                        onClick={() => setSearchFocused(false)}
                      >
                        <img src={imgUrl(p.images[0] || "", 480)} alt="" />
                        <div className="dk-search-item-info">
                          <b>{pickTri(lang, p.name)}</b>
                          <span className="tiny">{p.brand} · {p.unit}</span>
                        </div>
                        <b className="dk-search-item-price">{fmtToman(lang, p.price)}</b>
                      </Link>
                    ))}
                    <button type="button" className="dk-search-all" onClick={submitSearch}>
                      {pickText(lang, `مشاهده همه نتایج «${query}»`, `See all results for "${query}"`, "Tüm sonuçlar")}
                    </button>
                  </>
                ) : (
                  <p className="tiny" style={{ padding: "14px 16px", textAlign: "center" }}>
                    {pickText(lang, "کالایی با این نام پیدا نشد", "No matching items", "Sonuç yok")}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Minimal Action Cluster */}
          <div className="dk-actions">
            <button
              type="button"
              className="dk-min-ico"
              title={pickText(lang, "تغییر حالت شب/روز", "Toggle theme", "Tema")}
              aria-label="Theme"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              <Icon name="contrast" size={18} />
            </button>

            <Link
              href="/orders"
              className={`dk-min-ico${pathname.startsWith("/orders") ? " on" : ""}`}
              title={pickText(lang, "سفارش‌ها", "Orders", "Siparişler")}
              aria-label={pickText(lang, "سفارش‌ها", "Orders", "Siparişler")}
            >
              <Icon name="box" size={18} />
            </Link>

            <Link
              href="/tickets"
              className={`dk-min-ico${pathname.startsWith("/tickets") ? " on" : ""}`}
              title={pickText(lang, "تیکت و پشتیبانی", "Support", "Destek")}
              aria-label={pickText(lang, "تیکت و پشتیبانی", "Support", "Destek")}
            >
              <Icon name="ticket" size={18} />
            </Link>

            <Link
              href={user ? "/profile" : "/auth"}
              className={`dk-min-profile${pathname.startsWith("/profile") || pathname.startsWith("/auth") ? " on" : ""}`}
              aria-label={user ? user.name || "Profile" : "Sign in"}
            >
              {user?.avatar ? (
                <img src={user.avatar} alt="" className="dk-min-av" />
              ) : (
                <Icon name="user" size={17} />
              )}
              <span>{user ? (user.name?.split(" ")[0] || pickText(lang, "پروفایل", "Account", "Profil")) : pickText(lang, "ورود | ثبت‌نام", "Sign in", "Giriş")}</span>
            </Link>

            <span className="dk-act-div" aria-hidden="true" />

            <Link
              href="/bag"
              className={`dk-min-cart${pathname.startsWith("/bag") ? " on" : ""}`}
              aria-label={pickText(lang, "سبد خرید", "Cart", "Sepet")}
              title={pickText(lang, "سبد خرید", "Cart", "Sepet")}
            >
              <Icon name="bag" size={20} />
              {bagCount > 0 && <span className="dk-min-badge">{fmtNum(lang, bagCount)}</span>}
            </Link>
          </div>
        </div>
      </div>

      {/* Row 2: Category Navigation */}
      <div className="dk-cat-row">
        <div className="dk-container dk-cat-in">
          <nav className="dk-cats" aria-label="Supermarket categories">
            <Link href="/shop" className={`dk-cat-link dk-cat-link--bold${pathname === "/shop" ? " on" : ""}`}>
              <Icon name="grid" size={15} />
              <span>{pickText(lang, "همه کالاها", "All aisles", "Tümü")}</span>
            </Link>
            <Link href="/shop?amazing=true" className="dk-cat-link dk-cat-link--sale">
              <Icon name="tag" size={15} />
              <span>{pickText(lang, "شگفت‌انگیزها", "Amazing Deals", "Fırsatlar")}</span>
            </Link>
            {categories.map((c) => (
              <Link key={c.id} href={`/shop?c=${c.id}`} className="dk-cat-link">
                {pickTri(lang, c.name)}
              </Link>
            ))}
            {settings.enable_stories && stories.length > 0 && (
              <button type="button" className="dk-cat-link" onClick={() => openLooks(0)}>
                <Icon name="film" size={14} />
                <span>{pickText(lang, "استوری‌ها", "Stories", "Hikâyeler")}</span>
              </button>
            )}
          </nav>

          <Link href="/contact" className={`dk-zone-pill${settings.is_open_now === false ? " is-closed" : ""}`}>
            <Icon name={settings.is_open_now === false ? "clock" : "pin"} size={14} />
            <span>
              {settings.is_open_now === false
                ? pickText(lang, `بسته · شروع کار ${settings.open_time}`, `Closed · Opens ${settings.open_time}`, `Kapalı · ${settings.open_time}`)
                : settings.schedule_enabled
                  ? pickText(lang, `باز تا ${settings.close_time} · ارسال ولیعصر`, `Open until ${settings.close_time}`, `${settings.close_time}'a kadar açık`)
                  : pickText(lang, "ارسال فوری محدوده ولیعصر", "Valiasr Express", "Valiasr Hızlı")}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
