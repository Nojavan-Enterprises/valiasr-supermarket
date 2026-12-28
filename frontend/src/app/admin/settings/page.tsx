"use client";

import { useEffect, useState } from "react";
import { adminFlushCacheApi, adminSaveSettingsApi, adminSystemStatusApi, changePasswordApi, type AdminSystemStatusDTO } from "@/lib/api";
import { fmtNum, pickText } from "@/lib/i18n";
import type { StoreBranch, StoreSettingsDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { CustomSelect } from "@/components/CustomSelect";
import { Icon } from "@/components/Icon";
import { NojavanSig } from "@/components/NojavanSig";

const HOUR_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, "0");
  const m = i % 2 === 0 ? "00" : "30";
  const val = `${h}:${m}`;
  return { value: val, label: val };
});

export default function AdminSettingsPage() {
  const { lang, settings, refreshCatalog, toast } = useTiffany();
  const [form, setForm] = useState<StoreSettingsDTO>(settings);
  const [saving, setSaving] = useState(false);

  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [changingPass, setChangingPass] = useState(false);
  const [sysStatus, setSysStatus] = useState<AdminSystemStatusDTO | null>(null);
  const [flushing, setFlushing] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const loadSystemStatus = async () => {
    try {
      setSysStatus(await adminSystemStatusApi());
    } catch { }
  };

  useEffect(() => {
    loadSystemStatus();
  }, []);

  const handleSave = async (next: StoreSettingsDTO) => {
    setSaving(true);
    try {
      const saved = await adminSaveSettingsApi(next);
      setForm(saved);
      await refreshCatalog();
      toast(pickText(lang, "تنظیمات فروشگاه ذخیره شد", "Store settings saved", "Ayarlar kaydedildi"));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const addBranch = () => {
    const b: StoreBranch = {
      id: `branch-${Date.now()}`,
      city: { fa: "تهران", en: "Tehran", tr: "Tahran" },
      name: { fa: "شعبه جدید", en: "New Boutique", tr: "Yeni Mağaza" },
      address: { fa: "", en: "", tr: "" },
      phone: "",
      hours: ["10:00", "22:00"],
      postal: "",
    };
    setForm({ ...form, stores: [...form.stores, b] });
  };

  const updateBranch = (idx: number, patch: Partial<StoreBranch>) => {
    const next = form.stores.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    setForm({ ...form, stores: next });
  };

  const removeBranch = (idx: number) => {
    setForm({ ...form, stores: form.stores.filter((_, i) => i !== idx) });
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!curPass || newPass.length < 6) return;
    setChangingPass(true);
    try {
      await changePasswordApi(curPass, newPass);
      setCurPass("");
      setNewPass("");
      toast(pickText(lang, "رمز عبور تغییر کرد", "Password updated", "Şifre güncellendi"));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed");
    } finally {
      setChangingPass(false);
    }
  };

  const featureRows: { key: keyof StoreSettingsDTO; title: string; sub: string }[] = [
    { key: "store_open", title: pickText(lang, "سفارش‌گیری آنلاین", "Online ordering", "Online sipariş"), sub: pickText(lang, "باز یا بسته بودن ثبت سفارش و درگاه پرداخت", "Allow customers to checkout", "Siparişe izin ver") },
    { key: "announcement_enabled", title: pickText(lang, "نوار اطلاع‌رسانی بالای صفحه اصلی", "Top announcement bar", "Üst duyuru çubuğu"), sub: pickText(lang, "نمایش پیام تخفیف یا ارسال رایگان در بالای خانه", "Show promo message above hero", "Üst mesaj") },
    { key: "enable_stories", title: pickText(lang, "بخش استوری‌ها و لوک‌بوک", "Stories & Lookbook", "Hikâyeler"), sub: pickText(lang, "نمایش یا مخفی کردن استوری‌ها در فروشگاه", "Toggle editorial stories", "Hikâye modülü") },
    { key: "enable_reviews", title: pickText(lang, "نظرات و امتیازدهی محصولات", "Product reviews & ratings", "Ürün yorumları"), sub: pickText(lang, "امکان ثبت کامنت و ستاره روی صفحات محصول", "Allow customer comments on products", "Yorum sistemi") },
    { key: "auto_approve_reviews", title: pickText(lang, "انتشار خودکار نظرات", "Auto-approve reviews", "Otomatik onay"), sub: pickText(lang, "اگر خاموش باشد، نظرات قبل از انتشار در پنل تأیید می‌شوند", "Require admin approval when off", "Yorum onayı") },
    { key: "enable_coupons", title: pickText(lang, "کدهای تخفیف در سبد خرید", "Checkout discount codes", "İndirim kodları"), sub: pickText(lang, "نمایش کادر کد تخفیف هنگام تسویه حساب", "Show promo code field in bag", "Kupon alanı") },
    { key: "enable_cod", title: pickText(lang, "پرداخت درب منزل (COD)", "Cash / POS on Delivery", "Kapıda Ödeme"), sub: pickText(lang, "اجازه ثبت سفارش با تسویه هنگام تحویل توسط پیک", "Allow customers to pay at door", "Kapıda ödeme") },
    { key: "enable_delivery_slot", title: pickText(lang, "تعیین زمان تحویل با تقویم شمسی", "Jalali delivery date & slot picker", "Teslimat zamanı seçimi"), sub: pickText(lang, "نمایش تقویم ایرانی و انتخاب بازه زمانی ارسال هنگام ثبت سفارش", "Show Persian calendar & time windows at checkout", "Teslimat saati seçimi") },
    { key: "schedule_enabled", title: pickText(lang, "اعمال خودکار ساعت کاری فروشگاه", "Auto open/close schedule", "Otomatik çalışma saatleri"), sub: pickText(lang, "خارج از ساعت باز و بسته بودن تعریف‌شده، فروشگاه به‌صورت خودکار بسته نشان داده می‌شود", "Automatically open/close based on Tehran working hours", "Çalışma saatlerine göre aç/kapat") },
  ];

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">{pickText(lang, "پیکربندی فروشگاه", "Store Configuration", "Yapılandırma")}</p>
          <h1>{pickText(lang, "تنظیمات فروشگاه", "Store Settings", "Mağaza Ayarları")}</h1>
        </div>
        <button type="button" className="btn btn-val-primary btn-s" disabled={saving} onClick={() => handleSave(form)}>
          {saving ? "…" : pickText(lang, "ذخیره تغییرات", "Save changes", "Kaydet")}
        </button>
      </header>

      <div className="adm-settings-grid">
        {/* 1. Feature Toggles */}
        <section className="tadm-card">
          <p className="eyebrow">{pickText(lang, "۱. ماژول‌ها و امکانات فروشگاه", "1. Store Feature Modules", "1. Modüller")}</p>
          <div className="tadm-plist">
            {featureRows.map((fr) => {
              const active = Boolean(form[fr.key]);
              return (
                <div key={String(fr.key)} className="tadm-toggle-line">
                  <div>
                    <b>{fr.title}</b>
                    <p className="tiny">{fr.sub}</p>
                  </div>
                  <button
                    type="button"
                    className={`tadm-switch${active ? " on" : ""}`}
                    role="switch"
                    aria-checked={active}
                    onClick={() => handleSave({ ...form, [fr.key]: !active })}
                  >
                    <span />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Shipping, Announcement & Contact */}
        <section className="tadm-card">
          <p className="eyebrow">{pickText(lang, "۲. ارسال، اطلاع‌رسانی و راه‌های ارتباطی", "2. Delivery, Announcement & Contact", "2. Teslimat & İletişim")}</p>

          <div className="field">
            <label>{pickText(lang, "متن نوار اطلاع‌رسانی بالای سایت", "Announcement bar text", "Duyuru metni")}</label>
            <input
              value={form.announcement_text?.fa ?? ""}
              onChange={(e) => setForm({ ...form, announcement_text: { ...form.announcement_text, fa: e.target.value } })}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "زمان ارسال (روز کاری)", "Delivery days", "Teslimat günü")}</label>
              <input dir="ltr" inputMode="numeric" value={String(form.delivery_days)} onChange={(e) => setForm({ ...form, delivery_days: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 3) })} />
            </div>
            <div className="field">
              <label>{pickText(lang, "هزینه ارسال (تومان)", "Shipping cost", "Kargo ücreti")}</label>
              <input dir="ltr" inputMode="numeric" value={String(form.shipping_cost)} onChange={(e) => setForm({ ...form, shipping_cost: Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0) })} />
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "حداقل خرید برای ارسال رایگان (تومان · ۰ = غیرفعال)", "Free shipping min order (0 = off)", "Ücretsiz kargo limiti")}</label>
              <input dir="ltr" inputMode="numeric" value={String(form.free_shipping_threshold)} onChange={(e) => setForm({ ...form, free_shipping_threshold: Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0) })} />
            </div>
            <div className="field">
              <label>{pickText(lang, "ارسال رایگان پس از چند خرید (۰ = غیرفعال)", "Free shipping after N orders (0 = off)", "N sipariş sonrası ücretsiz")}</label>
              <input
                dir="ltr"
                inputMode="numeric"
                value={String(form.free_shipping_every_n_orders ?? 4)}
                onChange={(e) => setForm({ ...form, free_shipping_every_n_orders: Math.min(100, Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0)) })}
              />
            </div>
          </div>
          <p className="tiny" style={{ marginTop: -6, marginBottom: 14, lineHeight: 1.7 }}>
            {pickText(
              lang,
              form.free_shipping_every_n_orders > 0
                ? `قانون فعال: پس از هر ${form.free_shipping_every_n_orders} خرید مشتری، فقط ارسال خرید بعدی (سفارش ${form.free_shipping_every_n_orders + 1}ام) رایگان می‌شود و سپس به روال عادی برمی‌گردد.`
                : "ارسال رایگان دوره‌ای بر اساس تعداد خرید غیرفعال است.",
              form.free_shipping_every_n_orders > 0
                ? `Active: after ${form.free_shipping_every_n_orders} orders, only the next 1 order gets free shipping, then resets.`
                : "Loyalty free shipping is disabled.",
              "Sadakat kargo kuralı"
            )}
          </p>

          <div className="adm-hours-box">
            <div className="adm-hours-head">
              <b>{pickText(lang, "ساعت باز و بسته بودن فروشگاه (وقت تهران)", "Working Hours (Tehran Time)", "Çalışma Saatleri")}</b>
              <span className={`pay-pill ${form.is_open_now !== false ? "pay-pill--paid" : "pay-pill--failed"}`}>
                {form.is_open_now !== false
                  ? pickText(lang, `الان باز (${form.tehran_time || ""})`, `Open now (${form.tehran_time || ""})`, "Açık")
                  : pickText(lang, `الان بسته (${form.tehran_time || ""})`, `Closed (${form.tehran_time || ""})`, "Kapalı")}
              </span>
            </div>
            <div className="field-row" style={{ marginTop: 10 }}>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>{pickText(lang, "ساعت شروع کار (باز شدن)", "Opening time", "Açılış saati")}</label>
                <CustomSelect
                  value={form.open_time || "08:00"}
                  onChange={(v) => setForm({ ...form, open_time: v })}
                  options={HOUR_OPTIONS}
                />
              </div>
              <div className="field" style={{ marginBottom: 0 }}>
                <label>{pickText(lang, "ساعت پایان کار (بسته شدن)", "Closing time", "Kapanış saati")}</label>
                <CustomSelect
                  value={form.close_time || "23:30"}
                  onChange={(v) => setForm({ ...form, close_time: v })}
                  options={HOUR_OPTIONS}
                />
              </div>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label>Instagram</label>
              <input dir="ltr" value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} />
            </div>
            <div className="field">
              <label>Email</label>
              <input dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
        </section>

        {/* 3. Dynamic Branches / Stores Editor */}
        <section className="tadm-card">
          <div className="tadm-card-head">
            <p className="eyebrow">{pickText(lang, "۳. شعبه‌های حضوری", "3. Physical Boutiques", "3. Şubeler")}</p>
            <button type="button" className="btn btn-line btn-s" onClick={addBranch}>
              <Icon name="plus" size={14} />
              <span>{pickText(lang, "افزودن شعبه", "Add branch", "Şube ekle")}</span>
            </button>
          </div>
          <div className="tadm-plist">
            {form.stores.map((b, idx) => (
              <div key={b.id || idx} className="branch-edit-box">
                <div className="field-row">
                  <div className="field">
                    <label>{pickText(lang, "شهر", "City", "Şehir")}</label>
                    <input value={b.city?.fa ?? ""} onChange={(e) => updateBranch(idx, { city: { ...b.city, fa: e.target.value, en: b.city?.en || e.target.value } })} />
                  </div>
                  <div className="field">
                    <label>{pickText(lang, "نام شعبه", "Branch name", "Şube adı")}</label>
                    <input value={b.name?.fa ?? ""} onChange={(e) => updateBranch(idx, { name: { ...b.name, fa: e.target.value, en: b.name?.en || e.target.value } })} />
                  </div>
                </div>
                <div className="field">
                  <label>{pickText(lang, "آدرس", "Address", "Adres")}</label>
                  <input value={b.address?.fa ?? ""} onChange={(e) => updateBranch(idx, { address: { ...b.address, fa: e.target.value, en: b.address?.en || e.target.value } })} />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label>{pickText(lang, "تلفن", "Phone", "Telefon")}</label>
                    <input dir="ltr" value={b.phone ?? ""} onChange={(e) => updateBranch(idx, { phone: e.target.value, tel: e.target.value })} />
                  </div>
                  <div className="field" style={{ display: "flex", alignItems: "flex-end" }}>
                    <button type="button" className="btn btn-quiet btn-s" onClick={() => removeBranch(idx)}>
                      <Icon name="trash" size={14} />
                      <span>{pickText(lang, "حذف شعبه", "Remove", "Kaldır")}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Admin Security */}
        <form className="tadm-card" onSubmit={handlePassword}>
          <p className="eyebrow">{pickText(lang, "۴. امنیت حساب ادمین", "4. Admin security", "4. Güvenlik")}</p>
          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "رمز فعلی", "Current password", "Mevcut şifre")}</label>
              <input dir="ltr" type="password" value={curPass} required onChange={(e) => setCurPass(e.target.value)} />
            </div>
            <div className="field">
              <label>{pickText(lang, "رمز جدید", "New password", "Yeni şifre")}</label>
              <input dir="ltr" type="password" value={newPass} required minLength={6} onChange={(e) => setNewPass(e.target.value)} />
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-line btn-s" disabled={changingPass}>
              {changingPass ? "…" : pickText(lang, "تغییر رمز عبور", "Update password", "Şifreyi güncelle")}
            </button>
          </div>
        </form>

      </div>

      <footer className="tadm-foot">
        <NojavanSig />
      </footer>
    </div>
  );
}
