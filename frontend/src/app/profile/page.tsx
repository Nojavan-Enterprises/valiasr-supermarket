"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { changePasswordApi, deleteAvatarApi, patchMeApi, uploadAvatarApi } from "@/lib/api";
import { fmtNum, pickText } from "@/lib/i18n";
import { useTiffany, type ThemeMode } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { MapPicker } from "@/components/MapPicker";
import { NojavanSig } from "@/components/NojavanSig";

export default function ProfilePage() {
  const {
    lang,
    user,
    setUserDirect,
    logout,
    theme,
    setTheme,
    wishlist,
    orders,
    bagCount,
    fit,
    saveFit,
    address,
    saveAddress,
    openSheet,
    closeSheet,
    toast,
  } = useTiffany();

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    setUploadingAvatar(true);
    try {
      const updated = await uploadAvatarApi(file);
      setUserDirect(updated);
      toast(pickText(lang, "عکس پروفایل آپدیت شد", "Profile photo updated", "Profil fotoğrafı güncellendi"));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user?.avatar) return;
    try {
      const updated = await deleteAvatarApi();
      setUserDirect(updated);
      closeSheet();
      toast(pickText(lang, "عکس پروفایل حذف شد", "Photo removed", "Fotoğraf kaldırıldı"));
    } catch {}
  };

  const openEditProfileSheet = () => {
    if (!user) return;
    const EditForm = () => {
      const [nameVal, setNameVal] = useState(user.name);
      const [emailVal, setEmailVal] = useState(user.email);
      const [saving, setSaving] = useState(false);
      const [err, setErr] = useState("");
      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErr("");
            setSaving(true);
            try {
              const updated = await patchMeApi({ name: nameVal.trim(), email: emailVal.trim() });
              setUserDirect(updated);
              closeSheet();
              toast(pickText(lang, "پروفایل بروزرسانی شد", "Profile updated", "Profil güncellendi"));
            } catch (e2) {
              setErr(e2 instanceof Error ? e2.message : "Update failed");
            } finally {
              setSaving(false);
            }
          }}
        >
          <h2>{pickText(lang, "ویرایش پروفایل", "Edit profile", "Profili düzenle")}</h2>
          <p className="lede">
            {pickText(lang, "نام، ایمیل و عکس پروفایلت رو تغییر بده.", "Update your name, email and profile photo.", "Adını, e-postanı ve fotoğrafını güncelle.")}
          </p>

          <div className="avatar-sheet-row">
            <div className="avatar avatar--lg">
              {user.avatar ? <img src={user.avatar} alt={user.name} /> : (user.name || "T").charAt(0).toUpperCase()}
            </div>
            <div className="tadm-acts">
              <button
                type="button"
                className="btn btn-line btn-s"
                onClick={() => avatarInputRef.current?.click()}
              >
                <Icon name="camera" size={15} />
                <span>{pickText(lang, "آپلود عکس جدید", "Upload photo", "Fotoğraf yükle")}</span>
              </button>
              {user.avatar && (
                <button type="button" className="btn btn-quiet btn-s" onClick={handleRemoveAvatar}>
                  {pickText(lang, "حذف عکس", "Remove", "Kaldır")}
                </button>
              )}
            </div>
          </div>

          <div className="field">
            <label>{pickText(lang, "نام و نام خانوادگی", "Full name", "Ad soyad")}</label>
            <input value={nameVal} required onChange={(e) => setNameVal(e.target.value)} />
          </div>
          <div className="field">
            <label>{pickText(lang, "ایمیل", "Email", "E-posta")}</label>
            <input dir="ltr" type="email" value={emailVal} onChange={(e) => setEmailVal(e.target.value)} />
          </div>
          {err && <p className="auth-err">{err}</p>}
          <div style={{ height: 12 }} />
          <button className="btn btn-ink btn-block" type="submit" disabled={saving}>
            {saving ? "…" : pickText(lang, "ذخیره تغییرات", "Save changes", "Kaydet")}
          </button>
        </form>
      );
    };
    openSheet({ label: "Edit profile", content: <EditForm /> });
  };

  const openChangePasswordSheet = () => {
    const PassForm = () => {
      const [cur, setCur] = useState("");
      const [nextP, setNextP] = useState("");
      const [confirm, setConfirm] = useState("");
      const [saving, setSaving] = useState(false);
      const [err, setErr] = useState("");
      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErr("");
            if (nextP.length < 6) {
              setErr(pickText(lang, "رمز جدید حداقل ۶ کاراکتر باید باشه.", "New password must be at least 6 characters.", "En az 6 karakter olmalı."));
              return;
            }
            if (nextP !== confirm) {
              setErr(pickText(lang, "تکرار رمز جدید مطابقت نداره.", "Passwords do not match.", "Şifreler eşleşmiyor."));
              return;
            }
            setSaving(true);
            try {
              await changePasswordApi(cur, nextP);
              closeSheet();
              toast(pickText(lang, "رمز عبور با موفقیت تغییر کرد", "Password changed", "Şifre güncellendi"));
            } catch (e2) {
              setErr(e2 instanceof Error ? e2.message : "Could not change password");
            } finally {
              setSaving(false);
            }
          }}
        >
          <h2>{pickText(lang, "تغییر رمز عبور", "Change password", "Şifre değiştir")}</h2>
          <p className="lede">
            {pickText(lang, "رمز فعلی و رمز جدیدت رو وارد کن.", "Enter your current password and choose a new one.", "Mevcut ve yeni şifreni gir.")}
          </p>
          <div className="field" style={{ marginTop: 14 }}>
            <label>{pickText(lang, "رمز عبور فعلی", "Current password", "Mevcut şifre")}</label>
            <input dir="ltr" type="password" value={cur} required onChange={(e) => setCur(e.target.value)} />
          </div>
          <div className="field">
            <label>{pickText(lang, "رمز عبور جدید", "New password", "Yeni şifre")}</label>
            <input dir="ltr" type="password" value={nextP} required minLength={6} onChange={(e) => setNextP(e.target.value)} />
          </div>
          <div className="field">
            <label>{pickText(lang, "تکرار رمز عبور جدید", "Confirm new password", "Yeni şifre (tekrar)")}</label>
            <input dir="ltr" type="password" value={confirm} required minLength={6} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {err && <p className="auth-err">{err}</p>}
          <div style={{ height: 14 }} />
          <button className="btn btn-ink btn-block" type="submit" disabled={saving}>
            {saving ? "…" : pickText(lang, "ذخیره رمز جدید", "Update password", "Şifreyi güncelle")}
          </button>
        </form>
      );
    };
    openSheet({ label: "Change password", content: <PassForm /> });
  };

  const openFitSheet = () => {
    const FitForm = () => {
      const [b, setB] = useState(fit.bust);
      const [w, setW] = useState(fit.waist);
      const [h, setH] = useState(fit.hip);
      const [ht, setHt] = useState(fit.height);
      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveFit({ bust: b, waist: w, hip: h, height: ht });
            closeSheet();
            toast(pickText(lang, "اندازه‌هات ذخیره شد", "Fit saved", "Ölçülerin kaydedildi"));
          }}
        >
          <h2>{pickText(lang, "اندازه‌های من", "Your fit", "Ölçülerim")}</h2>
          <p className="lede">
            {pickText(
              lang,
              "",
              "Measurements so every product page suggests your exact studio size.",
              "Her ürün sayfasında sana en uygun bedeni önermek için."
            )}
          </p>
          <div className="field-row" style={{ marginTop: 16 }}>
            <div className="field">
              <label>{pickText(lang, "دور سینه (سانتی‌متر)", "Bust (cm)", "Göğüs (cm)")}</label>
              <input dir="ltr" inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} />
            </div>
            <div className="field">
              <label>{pickText(lang, "دور کمر (سانتی‌متر)", "Waist (cm)", "Bel (cm)")}</label>
              <input dir="ltr" inputMode="numeric" value={w} onChange={(e) => setW(e.target.value)} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "دور باسن (سانتی‌متر)", "Hip (cm)", "Kalça (cm)")}</label>
              <input dir="ltr" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value)} />
            </div>
            <div className="field">
              <label>{pickText(lang, "قد (سانتی‌متر)", "Height (cm)", "Boy (cm)")}</label>
              <input dir="ltr" inputMode="numeric" value={ht} onChange={(e) => setHt(e.target.value)} />
            </div>
          </div>
          <div style={{ height: 12 }} />
          <button className="btn btn-ink btn-block" type="submit">
            {pickText(lang, "ذخیره", "Save", "Kaydet")}
          </button>
        </form>
      );
    };
    openSheet({ label: "Fit", content: <FitForm /> });
  };

  const openAddressSheet = () => {
    const AddrForm = () => {
      const [c, setC] = useState(address.city);
      const [l, setL] = useState(address.line);
      const [p, setP] = useState(address.postal);
      const [aLat, setALat] = useState<number | null>(address.lat ?? null);
      const [aLng, setALng] = useState<number | null>(address.lng ?? null);
      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await saveAddress({ city: c.trim(), line: l.trim(), postal: p.trim(), lat: aLat, lng: aLng });
            closeSheet();
            toast(pickText(lang, "آدرس و موقعیت ذخیره شد", "Address saved", "Adres kaydedildi"));
          }}
        >
          <h2>{pickText(lang, "آدرس و موقعیت ارسال", "Delivery address & map", "Teslimat adresi")}</h2>
          <div className="field-row" style={{ marginTop: 14 }}>
            <div className="field">
              <label>{pickText(lang, "شهر", "City", "Şehir")}</label>
              <input value={c} onChange={(e) => setC(e.target.value)} />
            </div>
            <div className="field">
              <label>{pickText(lang, "کد پستی", "Postcode", "Posta kodu")}</label>
              <input dir="ltr" value={p} onChange={(e) => setP(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label>{pickText(lang, "آدرس", "Address", "Adres")}</label>
            <textarea rows={2} value={l} onChange={(e) => setL(e.target.value)} />
          </div>
          <div className="field">
            <label>{pickText(lang, "موقعیت روی نقشه (اختیاری)", "Map pin (optional)", "Harita konumu")}</label>
            <MapPicker
              lat={aLat}
              lng={aLng}
              onChange={({ lat: nl, lng: ng }) => { setALat(nl); setALng(ng); }}
              onAddressSuggest={({ line: sl, city: sc }) => {
                if (sl) setL(sl);
                if (sc) setC(sc);
              }}
            />
          </div>
          <div style={{ height: 10 }} />
          <button className="btn btn-val-primary btn-block" type="submit">
            {pickText(lang, "ذخیره آدرس", "Save address", "Kaydet")}
          </button>
        </form>
      );
    };
    openSheet({ label: "Address", content: <AddrForm /> });
  };

  const themes: { id: ThemeMode; label: string }[] = [
    { id: "auto", label: pickText(lang, "خودکار", "Auto", "Otomatik") },
    { id: "light", label: pickText(lang, "روشن", "Light", "Açık") },
    { id: "dark", label: pickText(lang, "تیره", "Dark", "Koyu") },
  ];

  const initial = (user?.name || "T").trim().charAt(0).toUpperCase();

  return (
    <div className="page-narrow">
      <div className="topgap" />
      <input ref={avatarInputRef} type="file" accept="image/*" hidden onChange={handleAvatarChange} />

      <header className="phead">
        <button
          type="button"
          className="avatar-btn"
          disabled={!user || uploadingAvatar}
          aria-label={pickText(lang, "تغییر عکس پروفایل", "Change profile photo", "Fotoğrafı değiştir")}
          onClick={() => (user ? avatarInputRef.current?.click() : undefined)}
        >
          <div className="avatar">
            {user?.avatar ? <img src={user.avatar} alt={user.name || ""} /> : initial}
          </div>
          {user && (
            <span className="avatar-cam" aria-hidden="true">
              <Icon name="camera" size={12} />
            </span>
          )}
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="serif" style={{ fontSize: 26, lineHeight: 1.2 }}>
            {user ? user.name || user.phone : pickText(lang, "مهمان", "Guest", "Misafir")}
          </h1>
          <p className="tiny" dir="ltr" style={{ marginTop: 3 }}>
            {user
              ? `${user.phone}${user.email ? ` · ${user.email}` : ""}`
              : pickText(lang, "برای همگام‌سازی وارد شو", "Sign in to sync", "Senkronize etmek için giriş yap")}
          </p>
        </div>

        {user ? (
          <button
            type="button"
            className="btn btn-line btn-s"
            onClick={() => {
              logout();
              toast(pickText(lang, "خارج شدی", "Signed out", "Çıkış yapıldı"));
            }}
          >
            {pickText(lang, "خروج", "Sign out", "Çıkış")}
          </button>
        ) : (
          <Link href="/auth" className="btn btn-ink btn-s">
            {pickText(lang, "ورود", "Sign in", "Giriş")}
          </Link>
        )}
      </header>

      <div className="stats">
        <Link href="/saved" className="stat">
          <b>{fmtNum(lang, wishlist.length)}</b>
          <span>{pickText(lang, "ذخیره‌شده", "Saved", "Kayıtlı")}</span>
        </Link>
        <Link href="/orders" className="stat">
          <b>{fmtNum(lang, orders.length)}</b>
          <span>{pickText(lang, "سفارش‌ها", "Orders", "Sipariş")}</span>
        </Link>
        <Link href="/bag" className="stat">
          <b>{fmtNum(lang, bagCount)}</b>
          <span>{pickText(lang, "سبد خرید", "Bag", "Sepet")}</span>
        </Link>
      </div>

      <div className="rows">
        {user && (
          <>
            <button className="row" type="button" onClick={openEditProfileSheet}>
              <Icon name="user" size={19} />
              <span className="row-label">{pickText(lang, "ویرایش پروفایل و عکس", "Edit profile & photo", "Profili düzenle")}</span>
              <Icon name="chevL" size={16} cls="chev" />
            </button>
            <button className="row" type="button" onClick={openChangePasswordSheet}>
              <Icon name="key" size={19} />
              <span className="row-label">{pickText(lang, "تغییر رمز عبور", "Change password", "Şifre değiştir")}</span>
              <Icon name="chevL" size={16} cls="chev" />
            </button>
          </>
        )}

        <Link className="row" href="/saved">
          <Icon name="heart" size={19} />
          <span className="row-label">{pickText(lang, "ذخیره‌شده‌ها", "Saved pieces", "Kaydedilenler")}</span>
          <span className="row-val">{fmtNum(lang, wishlist.length)}</span>
          <Icon name="chevL" size={16} cls="chev" />
        </Link>

        <Link className="row" href="/orders">
          <Icon name="box" size={19} />
          <span className="row-label">{pickText(lang, "سفارش‌های من", "My orders", "Siparişlerim")}</span>
          <span className="row-val">{fmtNum(lang, orders.length)}</span>
          <Icon name="chevL" size={16} cls="chev" />
        </Link>

        <Link className="row" href="/tickets">
          <Icon name="ticket" size={19} />
          <span className="row-label">{pickText(lang, "تیکت‌های پشتیبانی", "Support tickets", "Destek talepleri")}</span>
          <Icon name="chevL" size={16} cls="chev" />
        </Link>



        <button className="row" type="button" onClick={openAddressSheet}>
          <Icon name="pin" size={19} />
          <span className="row-label">{pickText(lang, "آدرس ارسال", "Delivery address", "Teslimat adresi")}</span>
          <span className="row-val">{address.city || ""}</span>
          <Icon name="chevL" size={16} cls="chev" />
        </button>

        <div className="row">
          <Icon name="contrast" size={19} />
          <span className="row-label">{pickText(lang, "ظاهر", "Appearance", "Görünüm")}</span>
          <div className="segset">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                className={theme === t.id ? "on" : undefined}
                onClick={() => setTheme(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {user?.role === "admin" && (
          <Link className="row" href="/admin">
            <Icon name="grid" size={19} />
            <span className="row-label">{pickText(lang, "پنل مدیریت سوپرمارکت", "Supermarket Admin", "Yönetim Paneli")}</span>
            <Icon name="chevL" size={16} cls="chev" />
          </Link>
        )}
      </div>

      <div className="rows">
        <Link className="row" href="/about">
          <Icon name="info" size={19} />
          <span className="row-label">{pickText(lang, "درباره‌ی ما", "About us", "Hakkımızda")}</span>
          <Icon name="chevL" size={16} cls="chev" />
        </Link>
        <Link className="row" href="/contact">
          <Icon name="store" size={19} />
          <span className="row-label">{pickText(lang, "شعبه‌ها و تماس", "Stores & contact", "Mağazalar")}</span>
          <Icon name="chevL" size={16} cls="chev" />
        </Link>
        <Link className="row" href="/terms">
          <Icon name="doc" size={19} />
          <span className="row-label">{pickText(lang, "قوانین و شرایط", "Terms & policies", "Koşullar")}</span>
          <Icon name="chevL" size={16} cls="chev" />
        </Link>
      </div>

      <div style={{ textAlign: "center", margin: "32px 0 16px" }}>
        <NojavanSig />
      </div>
    </div>
  );
}
