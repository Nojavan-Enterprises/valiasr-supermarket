"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  forgotPasswordApi,
  loginApi,
  registerApi,
  resetPasswordApi,
} from "@/lib/api";
import { pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { NojavanSig } from "@/components/NojavanSig";

type AuthMode = "login" | "register" | "reset";

export default function AuthPage() {
  const router = useRouter();
  const { lang, applyAuth, toast } = useTiffany();

  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Reset password state
  const [resetStep, setResetStep] = useState<1 | 2>(1);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);

  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErr("");
    setResetStep(1);
    setDevCode(null);
    setResetCode("");
    setNewPassword("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      if (mode === "reset") {
        if (resetStep === 1) {
          const r = await forgotPasswordApi(phone.trim());
          setResetStep(2);
          setDevCode(r.dev_code || null);
          toast(pickText(lang, "کد بازیابی پیامک شد", "Reset code sent", "Sıfırlama kodu gönderildi"));
        } else {
          const res = await resetPasswordApi(phone.trim(), resetCode.trim(), newPassword);
          await applyAuth(res);
          toast(pickText(lang, "رمز عبور با موفقیت تغییر کرد", "Password reset & signed in", "Şifre yenilendi"));
          router.replace(res.user.role === "admin" ? "/admin" : "/profile");
        }
        return;
      }

      const res =
        mode === "register"
          ? await registerApi({
              name: name.trim(),
              phone: phone.trim(),
              email: email.trim() || undefined,
              password,
            })
          : await loginApi(phone.trim(), password);
      await applyAuth(res);
      toast(
        mode === "register"
          ? pickText(lang, "ثبت‌نام با موفقیت انجام شد!", "Welcome to Valiasr Supermarket!", "Hoş geldin!")
          : pickText(lang, "با موفقیت وارد شدی", "Signed in", "Giriş yapıldı")
      );
      router.replace(res.user.role === "admin" ? "/admin" : "/profile");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "خطا در احراز هویت");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">
          <img className="val-logo-light" src="/assets/brand/valiasr-logo.png" alt="سوپرمارکت ولیعصر" />
          <img className="val-logo-dark" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
        </div>
        <h1 className="serif" style={{ fontSize: 26, marginTop: 6 }}>
          {mode === "login"
            ? pickText(lang, "ورود به حساب کاربری", "Sign in", "Giriş yap")
            : mode === "register"
              ? pickText(lang, "ساخت حساب کاربری", "Create account", "Hesap oluştur")
              : pickText(lang, "بازیابی رمز عبور", "Reset password", "Şifre sıfırla")}
        </h1>
        <p className="tiny" style={{ marginTop: 6 }}>
          {mode === "reset"
            ? pickText(
                lang,
                "شماره موبایل یا ایمیل حسابت رو وارد کن تا کد بازیابی برات پیامک بشه.",
                "Enter your phone or email to receive a password reset SMS.",
                "Sıfırlama kodu için telefon veya e-postanı gir."
              )
            : pickText(
                lang,
                "سبد خرید، آدرس‌ها و سفارش‌هات امن روی حسابت ذخیره می‌شن.",
                "Keep your cart, addresses and orders synced across devices.",
                "Sepetin, adreslerin ve siparişlerin her cihazda güvende."
              )}
        </p>

        {mode !== "reset" && (
          <div className="auth-tabs">
            <button type="button" className={mode === "login" ? "on" : undefined} onClick={() => switchMode("login")}>
              {pickText(lang, "ورود", "Sign in", "Giriş")}
            </button>
            <button type="button" className={mode === "register" ? "on" : undefined} onClick={() => switchMode("register")}>
              {pickText(lang, "ثبت‌نام", "Register", "Kayıt ol")}
            </button>
          </div>
        )}

        <form
          key={`${mode}-${resetStep}`}
          className="form-slide"
          onSubmit={handleSubmit}
          style={{ marginTop: mode === "reset" ? 20 : 0 }}
        >
          {mode === "register" && (
            <>
              <div className="field">
                <label>{pickText(lang, "نام و نام خانوادگی", "Full name", "Ad soyad")}</label>
                <input value={name} required onChange={(e) => setName(e.target.value)} />
              </div>

              <div className="field">
                <label>{pickText(lang, "شماره موبایل", "Mobile number", "Telefon numarası")}</label>
                <input
                  dir="ltr"
                  inputMode="tel"
                  value={phone}
                  required
                  placeholder="09123456789"
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="field">
                <label>{pickText(lang, "ایمیل (اختیاری)", "Email (optional)", "E-posta (isteğe bağlı)")}</label>
                <input dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </>
          )}

          {mode === "login" && (
            <div className="field">
              <label>{pickText(lang, "شماره موبایل یا ایمیل", "Phone or email", "Telefon veya e-posta")}</label>
              <input
                dir="ltr"
                value={phone}
                required
                placeholder="0912..."
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          )}

          {mode !== "reset" && (
            <div className="field">
              <label>{pickText(lang, "رمز عبور (حداقل ۶ کاراکتر)", "Password (min 6 chars)", "Şifre")}</label>
              <input
                dir="ltr"
                type="password"
                value={password}
                required
                minLength={6}
                placeholder="••••••"
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}

          {mode === "reset" && (
            <>
              <div className="field">
                <label>{pickText(lang, "شماره موبایل یا ایمیل", "Phone or email", "Telefon veya e-posta")}</label>
                <input
                  dir="ltr"
                  value={phone}
                  required
                  disabled={resetStep === 2}
                  placeholder="0912..."
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              {resetStep === 2 && (
                <>
                  {devCode && (
                    <div className="dev-code-box">
                      <Icon name="key" size={16} />
                      <span>
                        {pickText(lang, "کد بازیابی (حالت توسعه):", "Dev reset code:", "Kod:")}{" "}
                        <b dir="ltr">{devCode}</b>
                      </span>
                    </div>
                  )}
                  <div className="field">
                    <label>{pickText(lang, "کد تایید پیامکی", "SMS reset code", "Doğrulama kodu")}</label>
                    <input
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      placeholder="12345"
                      value={resetCode}
                      required
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                    />
                  </div>
                  <div className="field">
                    <label>{pickText(lang, "رمز عبور جدید (حداقل ۶ کاراکتر)", "New password (min 6 chars)", "Yeni şifre")}</label>
                    <input
                      dir="ltr"
                      type="password"
                      value={newPassword}
                      required
                      minLength={6}
                      placeholder="••••••"
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                </>
              )}
            </>
          )}

          {err && <p className="auth-err">{err}</p>}

          <div style={{ height: 14 }} />
          <button type="submit" className="btn btn-val-primary btn-block" disabled={loading}>
            {loading
              ? "…"
              : mode === "login"
                ? pickText(lang, "ورود", "Sign in", "Giriş yap")
                : mode === "register"
                  ? pickText(lang, "ثبت‌نام و ورود", "Create account", "Kayıt ol")
                  : resetStep === 1
                    ? pickText(lang, "دریافت کد بازیابی پیامکی", "Send reset SMS", "Kod gönder")
                    : pickText(lang, "تغییر رمز و ورود", "Reset password & sign in", "Şifreyi yenile")}
          </button>
        </form>

        <div className="auth-links">
          {mode === "login" && (
            <button type="button" className="link-more" onClick={() => switchMode("reset")}>
              <Icon name="key" size={14} />
              <span>{pickText(lang, "رمز عبورت رو فراموش کردی؟", "Forgot your password?", "Şifreni mi unuttun?")}</span>
            </button>
          )}
          {mode === "reset" && (
            <button type="button" className="link-more" onClick={() => switchMode("login")}>
              <span>{pickText(lang, "برگشت به صفحه ورود", "Back to sign in", "Girişe dön")}</span>
            </button>
          )}
          <Link href="/" className="tiny">
            {pickText(lang, "ادامه بدون ورود ←", "Continue as guest", "Giriş yapmadan devam et")}
          </Link>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: 22 }}>
        <NojavanSig />
      </div>
    </div>
  );
}
