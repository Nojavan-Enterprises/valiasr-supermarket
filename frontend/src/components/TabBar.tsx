"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { fmtNum, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon, type IconName } from "./Icon";

export function TabBar() {
  const pathname = usePathname();
  const { lang, bagCount } = useTiffany();

  const tabs: { id: string; to: string; label: string; ico: IconName }[] = [
    { id: "home", to: "/", label: pickText(lang, "خانه", "Home", "Ana"), ico: "home" },
    { id: "shop", to: "/shop", label: pickText(lang, "کالاها", "Shop", "Market"), ico: "grid" },
    { id: "bag", to: "/bag", label: pickText(lang, "سبد خرید", "Cart", "Sepet"), ico: "bag" },
    { id: "orders", to: "/orders", label: pickText(lang, "سفارش‌ها", "Orders", "Sipariş"), ico: "box" },
    { id: "profile", to: "/profile", label: pickText(lang, "حساب", "Account", "Profil"), ico: "user" },
  ];

  let active = "home";
  if (pathname.startsWith("/shop") || pathname.startsWith("/p/") || pathname.startsWith("/c/")) active = "shop";
  else if (pathname.startsWith("/bag") || pathname.startsWith("/payment")) active = "bag";
  else if (pathname.startsWith("/orders")) active = "orders";
  else if (pathname.startsWith("/profile") || pathname.startsWith("/saved") || pathname.startsWith("/auth") || pathname.startsWith("/tickets")) active = "profile";

  return (
    <nav className="dk-tabbar" aria-label="Mobile navigation">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.to}
          className={`dk-tab${active === t.id ? " on" : ""}`}
        >
          <span className="dk-tab-ico">
            <Icon name={t.ico} size={21} />
            {t.id === "bag" && bagCount > 0 && (
              <span className="dk-tab-dot">{fmtNum(lang, bagCount)}</span>
            )}
          </span>
          <span>{t.label}</span>
        </Link>
      ))}
    </nav>
  );
}
