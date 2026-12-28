"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { adminDashboardApi } from "@/lib/api";
import { fmtNum, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon, type IconName } from "./Icon";

interface NavItem {
  href: string;
  label: string;
  ico: IconName;
  exact?: boolean;
  badge?: number;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, settings, authReady, user, logout, theme, setTheme, toast } = useTiffany();

  const isLogin = pathname === "/admin/login";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeOrders, setActiveOrders] = useState(0);
  const [pendingReviews, setPendingReviews] = useState(0);
  const [openTickets, setOpenTickets] = useState(0);
  const [chatUnread, setChatUnread] = useState(0);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (drawerOpen) document.body.classList.add("locked");
    else document.body.classList.remove("locked");
    return () => document.body.classList.remove("locked");
  }, [drawerOpen]);

  useEffect(() => {
    if (!authReady || isLogin) return;
    if (!user || user.role !== "admin") {
      router.replace("/admin/login");
      return;
    }
    let alive = true;
    const pull = async () => {
      try {
        const d = await adminDashboardApi(14);
        if (alive) {
          setActiveOrders(d.orders_active);
          setPendingReviews(d.reviews_pending ?? 0);
          setOpenTickets(d.tickets_open ?? 0);
          setChatUnread(d.chat_unread ?? 0);
        }
      } catch {}
    };
    pull();
    const t = window.setInterval(pull, 15000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [authReady, isLogin, user, router]);

  if (isLogin) return <div key={pathname} className="page-fade">{children}</div>;
  if (!authReady || !user || user.role !== "admin") {
    return (
      <div className="auth-wrap" style={{ textAlign: "center" }}>
        <p className="tiny">{pickText(lang, "در حال بررسی دسترسی مدیریت…", "Checking admin session…", "Kontrol ediliyor…")}</p>
      </div>
    );
  }

  const groups: NavGroup[] = [
    {
      title: pickText(lang, "عملیات و فروش", "Operations", "Satış"),
      items: [
        { href: "/admin", label: pickText(lang, "داشبورد", "Dashboard", "Panel"), ico: "grid", exact: true },
        { href: "/admin/orders", label: pickText(lang, "سفارش‌ها", "Orders", "Siparişler"), ico: "box", badge: activeOrders },
        { href: "/admin/coupons", label: pickText(lang, "کد تخفیف", "Coupons", "Kuponlar"), ico: "tag" },
      ],
    },
    {
      title: pickText(lang, "قفسه و ویترین", "Catalog", "Katalog"),
      items: [
        { href: "/admin/products", label: pickText(lang, "کالاها و دسته‌ها", "Products", "Ürünler"), ico: "bag" },
        { href: "/admin/banners", label: pickText(lang, "بنرها و اسلایدر", "Banners", "Bannerlar"), ico: "image" },
        { href: "/admin/stories", label: pickText(lang, "استوری‌ها", "Stories", "Hikâyeler"), ico: "film" },
      ],
    },
    {
      title: pickText(lang, "مشتریان", "Customers", "Müşteriler"),
      items: [
        { href: "/admin/chat", label: pickText(lang, "چت زنده", "Live Chat", "Canlı Destek"), ico: "headset", badge: chatUnread },
        { href: "/admin/tickets", label: pickText(lang, "تیکت‌ها", "Tickets", "Talepler"), ico: "ticket", badge: openTickets },
        { href: "/admin/reviews", label: pickText(lang, "نظرات", "Reviews", "Yorumlar"), ico: "message", badge: pendingReviews },
        { href: "/admin/users", label: pickText(lang, "کاربران", "Users", "Kullanıcılar"), ico: "users" },
      ],
    },
    {
      title: pickText(lang, "گزارش و سیستم", "System", "Sistem"),
      items: [
        { href: "/admin/traffic", label: pickText(lang, "آمار بازدید", "Traffic", "Trafik"), ico: "chart" },
        { href: "/admin/settings", label: pickText(lang, "تنظیمات", "Settings", "Ayarlar"), ico: "settings" },
      ],
    },
  ];

  const flatNav = groups.flatMap((g) => g.items);
  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  const currentItem = flatNav.find((n) => isActive(n.href, n.exact)) || flatNav[0];
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  const handleLogout = () => {
    logout();
    toast(pickText(lang, "از پنل مدیریت خارج شدید", "Signed out", "Çıkış yapıldı"));
    router.replace("/admin/login");
  };

  const totalAlerts = activeOrders + chatUnread + openTickets;

  const renderNavContent = () => (
    <>
      <div className="tadm-nav-groups">
        {groups.map((grp) => (
          <div key={grp.title} className="tadm-nav-grp">
            <span className="tadm-nav-grp-title">{grp.title}</span>
            <div className="tadm-nav">
              {grp.items.map((n) => {
                const on = isActive(n.href, n.exact);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={`tadm-nav-link${on ? " on" : ""}`}
                    aria-current={on ? "page" : undefined}
                    onClick={() => setDrawerOpen(false)}
                  >
                    <Icon name={n.ico} size={16} />
                    <span>{n.label}</span>
                    {n.badge && n.badge > 0 ? (
                      <span className="tadm-nav-badge">{fmtNum(lang, n.badge)}</span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="tadm-side-foot">
        <div className="tadm-admin-card">
          <div className="tadm-admin-av">
            {user.avatar ? <img src={user.avatar} alt="" /> : (user.name || "A").trim().charAt(0).toUpperCase()}
          </div>
          <div className="tadm-admin-meta">
            <b>{user.name || pickText(lang, "مدیر سوپرمارکت", "Manager", "Yönetici")}</b>
            <span dir="ltr">{user.phone}</span>
          </div>
          <button
            type="button"
            className="tadm-logout-mini"
            onClick={handleLogout}
            aria-label="Logout"
            title={pickText(lang, "خروج", "Sign out", "Çıkış")}
          >
            <Icon name="logout" size={15} />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="tadm">
      {/* Slim Desktop Sidebar */}
      <aside className="tadm-side" aria-label="Admin navigation">
        <div className="tadm-brand">
          <Link href="/admin" className="dk-adm-logo">
            <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" />
            <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
          </Link>
        </div>
        {renderNavContent()}
      </aside>

      {/* Content Column: Sticky Slim Topbar (Mobile + Desktop) + Fluid Main */}
      <div className="tadm-body-col">
        <header className="tadm-bar">
          <div className="tadm-bar-start">
            <button
              type="button"
              className="tadm-menu-btn"
              aria-label={pickText(lang, "منو", "Menu", "Menü")}
              onClick={() => setDrawerOpen(true)}
            >
              <Icon name="menu" size={18} />
              {totalAlerts > 0 && <i className="tadm-menu-dot" />}
            </button>
            <span className="tadm-bar-crumb">
              <Icon name={currentItem.ico} size={15} />
              <b>{currentItem.label}</b>
            </span>
          </div>

          <div className="tadm-bar-end">
            <Link href="/admin/settings" className={`tadm-status-chip${settings.is_open_now !== false ? " is-open" : " is-off"}`}>
              <i />
              <span>
                {settings.is_open_now !== false
                  ? pickText(lang, `باز (${settings.open_time}–${settings.close_time})`, `Open (${settings.open_time}–${settings.close_time})`, "Açık")
                  : pickText(lang, "بسته", "Closed", "Kapalı")}
              </span>
            </Link>

            <button type="button" className="tadm-bar-btn" onClick={toggleTheme} aria-label="Theme" title={pickText(lang, "حالت شب/روز", "Theme", "Tema")}>
              <Icon name="contrast" size={16} />
            </button>

            <Link href="/" className="tadm-bar-btn tadm-bar-btn--txt">
              <Icon name="external" size={15} />
              <span>{pickText(lang, "فروشگاه", "Storefront", "Mağaza")}</span>
            </Link>
          </div>
        </header>

        <main className="tadm-main">
          <div key={pathname} className="tadm-wrap page-fade">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Slide-In Admin Drawer */}
      <div className={`tadm-drawer-root${drawerOpen ? " is-open" : ""}`} aria-hidden={!drawerOpen}>
        <div className="tadm-drawer-veil" onClick={() => setDrawerOpen(false)} />
        <aside className="tadm-drawer-panel" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div className="tadm-drawer-head">
            <Link href="/admin" className="dk-adm-logo" onClick={() => setDrawerOpen(false)}>
              <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" />
              <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
            </Link>
            <button type="button" className="tadm-bar-btn" onClick={() => setDrawerOpen(false)} aria-label="Close">
              <Icon name="close" size={17} />
            </button>
          </div>
          {renderNavContent()}
        </aside>
      </div>
    </div>
  );
}
