"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { loginApi } from "@/lib/api";
import { pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { NojavanSig } from "@/components/NojavanSig";

export default function AdminLoginPage() {
  const router = useRouter();
  const { lang, applyAuth, toast } = useTiffany();

  const [identifier, setIdentifier] = useState("admin@valiasrmarket.ir");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const res = await loginApi(identifier.trim(), password);
      if (res.user.role !== "admin") {
        setErr(pickText(lang, "این حساب دسترسی ادمین نداره.", "This account is not an admin.", "Bu hesap yönetici değil."));
        return;
      }
      await applyAuth(res);
      toast(pickText(lang, "خوش آمدید به پنل مدیریت سوپرمارکت ولیعصر", "Welcome to Valiasr Admin", "Yönetim paneline hoş geldin"));
      router.replace("/admin");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo"><img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" /><img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" /></div><p className="eyebrow" style={{ marginTop: 8 }}>پنل مدیریت سوپرمارکت ولیعصر</p>
        <h1 className="serif" style={{ fontSize: 28, marginTop: 6 }}>
          {pickText(lang, "ورود مدیریت", "Admin Sign In", "Yönetici Girişi")}
        </h1>
        <p className="tiny" style={{ marginTop: 6 }}>
          {pickText(
            lang,
            "مدیریت سفارش‌ها، محصولات، کاربران ثبت‌نام‌شده و تنظیمات فروشگاه.",
            "Manage orders, products, registered users and store settings.",
            "Siparişleri, ürünleri, kullanıcıları ve mağaza ayarlarını yönet."
          )}
        </p>

        <form onSubmit={handleSubmit} style={{ marginTop: 20 }}>
          <div className="field">
            <label>{pickText(lang, "ایمیل یا شماره موبایل", "Email or phone", "E-posta veya telefon")}</label>
            <input dir="ltr" value={identifier} required onChange={(e) => setIdentifier(e.target.value)} />
          </div>
          <div className="field">
            <label>{pickText(lang, "رمز عبور", "Password", "Şifre")}</label>
            <input
              dir="ltr"
              type="password"
              value={password}
              required
              placeholder="••••••••"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {err && <p className="auth-err">{err}</p>}
          <div style={{ height: 14 }} />
          <button type="submit" className="btn btn-ink btn-block" disabled={loading}>
            {loading ? "…" : pickText(lang, "ورود به پنل", "Sign in", "Giriş yap")}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: 18 }}>
          <Link href="/" className="tiny">
            {pickText(lang, "برگشت به فروشگاه ←", "Back to storefront", "Mağazaya dön")}
          </Link>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: 22 }}>
        <NojavanSig />
      </div>
    </div>
  );
}
