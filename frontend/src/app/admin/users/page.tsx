"use client";

import { useCallback, useEffect, useState } from "react";
import { adminUpdateUserApi, adminUsersApi, type AdminUsersPage } from "@/lib/api";
import { fmtDate, fmtNum, fmtToman, pickText } from "@/lib/i18n";
import type { UserDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { Pagination } from "@/components/Pagination";

export default function AdminUsersPage() {
  const { lang, user: currentAdmin, toast } = useTiffany();
  const [data, setData] = useState<AdminUsersPage | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try {
      setData(await adminUsersApi(page, 15, q.trim()));
    } catch {}
  }, [page, q]);

  useEffect(() => {
    const t = window.setTimeout(load, q ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [load, q]);

  const toggleActive = async (u: UserDTO) => {
    try {
      await adminUpdateUserApi(u.id, { is_active: !u.is_active });
      toast(`${u.name || u.phone} → ${!u.is_active ? "active" : "disabled"}`);
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed");
    }
  };

  const toggleRole = async (u: UserDTO) => {
    const nextRole = u.role === "admin" ? "customer" : "admin";
    try {
      await adminUpdateUserApi(u.id, { role: nextRole });
      toast(`${u.name || u.phone} → ${nextRole}`);
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed");
    }
  };

  const stats = data?.stats ?? { total: 0, customers: 0, admins: 0 };
  const list = data?.items ?? [];

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">JWT &amp; Database</p>
          <h1>{pickText(lang, "کاربران", "Users", "Kullanıcılar")}</h1>
        </div>
        <button type="button" className="btn btn-line btn-s" onClick={load}>
          <Icon name="refresh" size={16} />
          <span>{pickText(lang, "بروزرسانی", "Refresh", "Yenile")}</span>
        </button>
      </header>

      <section className="tadm-kpis tadm-kpis--3">
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "کل حساب‌ها", "Total accounts", "Toplam hesap")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, stats.total)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "مشتری‌ها", "Customers", "Müşteriler")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, stats.customers)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "مدیران سوپرمارکت", "Admins", "Yöneticiler")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, stats.admins)}</strong>
        </div>
      </section>

      <div className="tadm-toolbar">
        <label className="tadm-search">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={q}
            placeholder={pickText(lang, "نام، موبایل یا ایمیل…", "Name, phone or email…", "Ad, telefon veya e-posta…")}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
          />
        </label>
      </div>

      <div className="tadm-plist">
        {list.map((u) => (
          <div key={u.id} className="tadm-row" style={{ opacity: u.is_active ? 1 : 0.55 }}>
            <div className="tadm-row-main">
              <div className="tadm-avatar">
                {u.avatar ? <img src={u.avatar} alt="" /> : (u.name || u.phone || "U").trim().charAt(0).toUpperCase()}
              </div>
              <div className="tadm-row-text">
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <b>{u.name || "—"}</b>
                  <span className={`tadm-pill${u.role === "admin" ? " tadm-pill--delivered" : ""}`}>{u.role}</span>
                </div>
                <span className="tiny">
                  <span dir="ltr">{u.phone}</span>
                  {u.email ? ` · ${u.email}` : ""} · {fmtNum(lang, u.order_count ?? 0)}{" "}
                  {pickText(lang, "سفارش", "orders", "sipariş")} ({fmtToman(lang, u.total_spent ?? 0)})
                </span>
                <span className="tiny">
                  {pickText(lang, "عضویت:", "Joined:", "Kayıt:")} {fmtDate(lang, u.created_at)}
                </span>
              </div>
            </div>
            <div className="tadm-acts" style={{ alignItems: "center" }}>
              {u.id !== currentAdmin?.id && (
                <>
                  <button type="button" className="btn btn-line btn-s" onClick={() => toggleRole(u)}>
                    {u.role === "admin" ? "Customer" : "Admin"}
                  </button>
                  <button
                    type="button"
                    className={`tadm-switch${u.is_active ? " on" : ""}`}
                    role="switch"
                    aria-checked={u.is_active}
                    onClick={() => toggleActive(u)}
                  >
                    <span />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />}
    </div>
  );
}
