"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminBannersApi,
  adminDeleteBannerApi,
  adminResetBannersApi,
  adminToggleBannerApi,
  adminUploadBannerPhotoApi,
  adminUpsertBannerApi,
} from "@/lib/api";
import { fmtNum, pickText, pickTri } from "@/lib/i18n";
import type { BannerDTO, BannerSlot } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { CustomSelect } from "@/components/CustomSelect";
import { Icon } from "@/components/Icon";

function BannerEditor({
  initial,
  defaultSlot,
  countInSlot,
  onDone,
  onCancel,
}: {
  initial: BannerDTO | null;
  defaultSlot: BannerSlot;
  countInSlot: number;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const { lang, categories, toast } = useTiffany();
  const [slot, setSlot] = useState<BannerSlot>(initial?.slot ?? defaultSlot);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [img, setImg] = useState(initial?.img ?? "");
  const [href, setHref] = useState(initial?.href ?? "/shop");
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? countInSlot));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUploading(true);
    try {
      const res = await adminUploadBannerPhotoApi(f, slot);
      setImg(res.url);
      toast(pickText(lang, "تصویر بنر آپلود شد", "Banner image uploaded", "Görsel yüklendi"));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!img.trim() || saving) {
      toast(pickText(lang, "لطفاً ابتدا عکس بنر را آپلود کنید", "Please upload a banner image first", "Lütfen görsel yükleyin"));
      return;
    }
    setSaving(true);
    try {
      await adminUpsertBannerApi({
        id: initial?.id,
        slot,
        title: title.trim(),
        img: img.trim(),
        href: href.trim() || "/shop",
        visible: initial?.visible ?? true,
        sortOrder: Number(sortOrder) || 0,
      });
      await onDone();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const quickLinks = [
    { label: pickText(lang, "همه کالاها", "All shop", "Tümü"), url: "/shop" },
    { label: pickText(lang, "شگفت‌انگیزها", "Amazing deals", "Fırsatlar"), url: "/shop?amazing=true" },
    ...categories.slice(0, 6).map((c) => ({ label: pickTri(lang, c.name), url: `/shop?c=${c.id}` })),
  ];

  return (
    <form onSubmit={handleSubmit}>
      <h2>
        {initial
          ? pickText(lang, "ویرایش بنر", "Edit Banner", "Banner Düzenle")
          : pickText(lang, "افزودن بنر جدید", "New Banner", "Yeni Banner")}
      </h2>

      <div className="field" style={{ marginTop: 14 }}>
        <label>{pickText(lang, "جایگاه نمایش در صفحه اصلی", "Placement slot", "Konum")}</label>
        <CustomSelect
          value={slot}
          onChange={(v) => setSlot(v as BannerSlot)}
          options={[
            { value: "hero", label: pickText(lang, "اسلایدر اصلی بالا (تمام‌عرض ۱۶۰۰×۴۶۰)", "Top Hero Slider (1600×460)", "Ana Slider") },
            { value: "promo_top", label: pickText(lang, "بنرهای ۴تایی ردیف اول (۶۴۰×۴۰۰)", "4-Col Promo Row 1 (640×400)", "4'lü Banner 1") },
            { value: "promo_bottom", label: pickText(lang, "بنرهای ۴تایی ردیف دوم (۶۴۰×۴۰۰)", "4-Col Promo Row 2 (640×400)", "4'lü Banner 2") },
          ]}
        />
      </div>

      {/* Pure Image Banner Upload + Preview */}
      <div className="adm-banner-upload">
        <div className={`adm-banner-prev adm-banner-prev--${slot}`}>
          {img ? (
            <img src={img} alt={title || "Banner preview"} />
          ) : (
            <div className="adm-banner-empty">
              <Icon name="image" size={28} />
              <span className="tiny">
                {slot === "hero"
                  ? pickText(lang, "پیشنهاد ابعاد: ۱۶۰۰×۴۶۰ پیکسل (فقط تصویر)", "Recommended: 1600×460 image", "1600×460")
                  : pickText(lang, "پیشنهاد ابعاد: ۶۴۰×۴۰۰ پیکسل (فقط تصویر)", "Recommended: 640×400 image", "640×400")}
              </span>
            </div>
          )}
        </div>
        <div className="tadm-acts" style={{ marginTop: 10 }}>
          <button type="button" className="btn btn-val-primary btn-s" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Icon name="camera" size={15} />
            <span>
              {uploading
                ? "…"
                : img
                  ? pickText(lang, "تغییر عکس بنر", "Replace image", "Görseli değiştir")
                  : pickText(lang, "آپلود عکس بنر", "Upload banner image", "Görsel yükle")}
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleUpload} />
        </div>
      </div>

      <div className="field-row" style={{ marginTop: 16 }}>
        <div className="field">
          <label>{pickText(lang, "عنوان (فقط برای دسترسی‌پذیری و مدیریت)", "Title / Alt label", "Başlık")}</label>
          <input value={title} placeholder={pickText(lang, "مثلاً: تخفیف لبنیات هفته", "e.g. Dairy Deals", "Başlık")} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label>{pickText(lang, "ترتیب نمایش", "Sort order", "Sıra")}</label>
          <input dir="ltr" inputMode="numeric" value={sortOrder} onChange={(e) => setSortOrder(e.target.value.replace(/\D/g, ""))} />
        </div>
      </div>

      <div className="field">
        <label>{pickText(lang, "لینک مقصد هنگام کلیک روی بنر", "Click destination URL", "Bağlantı")}</label>
        <input dir="ltr" value={href} placeholder="/shop?amazing=true" onChange={(e) => setHref(e.target.value)} />
        <div className="sizes" style={{ marginTop: 8 }}>
          {quickLinks.map((ql) => (
            <button
              key={ql.url}
              type="button"
              className={`chip${href === ql.url ? " on" : ""}`}
              onClick={() => setHref(ql.url)}
            >
              {ql.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
        <button type="button" className="btn btn-line" onClick={onCancel}>
          {pickText(lang, "انصراف", "Cancel", "İptal")}
        </button>
        <button type="submit" className="btn btn-val-primary" disabled={saving}>
          {saving ? "…" : pickText(lang, "ذخیره بنر", "Save banner", "Kaydet")}
        </button>
      </div>
    </form>
  );
}

export default function AdminBannersPage() {
  const { lang, refreshCatalog, openSheet, closeSheet, toast } = useTiffany();
  const [banners, setBanners] = useState<BannerDTO[]>([]);
  const [slotTab, setSlotTab] = useState<BannerSlot>("hero");

  const load = useCallback(async () => {
    try {
      setBanners(await adminBannersApi());
    } catch {}
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = banners.filter((b) => b.slot === slotTab);

  const openEditor = (existing: BannerDTO | null) => {
    openSheet({
      label: "Banner editor",
      content: (
        <BannerEditor
          initial={existing}
          defaultSlot={slotTab}
          countInSlot={list.length}
          onCancel={closeSheet}
          onDone={async () => {
            closeSheet();
            await load();
            await refreshCatalog();
            toast(pickText(lang, "بنر ذخیره شد", "Banner saved", "Kaydedildi"));
          }}
        />
      ),
    });
  };

  const heroCount = banners.filter((b) => b.slot === "hero").length;
  const topCount = banners.filter((b) => b.slot === "promo_top").length;
  const botCount = banners.filter((b) => b.slot === "promo_bottom").length;

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">{pickText(lang, "صفحه اصلی فروشگاه", "Homepage Visuals", "Ana Sayfa")}</p>
          <h1>{pickText(lang, "مدیریت بنرها و اسلایدر", "Banners & Hero Slider", "Banner Yönetimi")}</h1>
        </div>
        <div className="tadm-acts">
          <button
            type="button"
            className="btn btn-line btn-s"
            onClick={async () => {
              await adminResetBannersApi();
              await load();
              await refreshCatalog();
              toast(pickText(lang, "بنرهای پیش‌فرض بازیابی شدند", "Default banners restored", "Sıfırlandı"));
            }}
          >
            {pickText(lang, "بازنشانی پیش‌فرض", "Reset defaults", "Sıfırla")}
          </button>
          <button type="button" className="btn btn-val-primary btn-s" onClick={() => openEditor(null)}>
            <Icon name="plus" size={16} />
            <span>{pickText(lang, "بنر جدید", "New banner", "Yeni banner")}</span>
          </button>
        </div>
      </header>

      <div className="tadm-seg">
        <button type="button" className={slotTab === "hero" ? "on" : undefined} onClick={() => setSlotTab("hero")}>
          {pickText(lang, "اسلایدر اصلی بالا", "Hero Slider", "Ana Slider")} ({fmtNum(lang, heroCount)})
        </button>
        <button type="button" className={slotTab === "promo_top" ? "on" : undefined} onClick={() => setSlotTab("promo_top")}>
          {pickText(lang, "بنرهای ۴تایی ردیف ۱", "Promo Row 1", "4'lü Banner 1")} ({fmtNum(lang, topCount)})
        </button>
        <button type="button" className={slotTab === "promo_bottom" ? "on" : undefined} onClick={() => setSlotTab("promo_bottom")}>
          {pickText(lang, "بنرهای ۴تایی ردیف ۲", "Promo Row 2", "4'lü Banner 2")} ({fmtNum(lang, botCount)})
        </button>
      </div>

      {list.length ? (
        <div className={slotTab === "hero" ? "adm-banners-hero" : "adm-banners-quad"}>
          {list.map((b) => (
            <article key={b.id} className="adm-banner-card" style={{ opacity: b.visible ? 1 : 0.52 }}>
              <div className={`adm-banner-img adm-banner-img--${b.slot}`}>
                <img src={b.img} alt={b.title || "Banner"} loading="lazy" />
                <span className="tadm-story-order" dir="ltr">#{fmtNum(lang, b.sortOrder + 1)}</span>
              </div>
              <div className="adm-banner-body">
                <div>
                  <b>{b.title || "—"}</b>
                  <span className="tiny" dir="ltr" style={{ display: "block", marginTop: 2 }}>{b.href}</span>
                </div>
                <div className="tadm-acts" style={{ alignItems: "center" }}>
                  <button
                    type="button"
                    className={`tadm-switch${b.visible ? " on" : ""}`}
                    role="switch"
                    aria-checked={b.visible}
                    onClick={async () => {
                      await adminToggleBannerApi(b.id);
                      await load();
                      await refreshCatalog();
                    }}
                  >
                    <span />
                  </button>
                  <button type="button" className="tadm-iconbtn" aria-label="Edit" onClick={() => openEditor(b)}>
                    <Icon name="pencil" size={15} />
                  </button>
                  <button
                    type="button"
                    className="tadm-iconbtn"
                    aria-label="Delete"
                    onClick={async () => {
                      await adminDeleteBannerApi(b.id);
                      await load();
                      await refreshCatalog();
                      toast(pickText(lang, "بنر حذف شد", "Banner deleted", "Silindi"));
                    }}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="tadm-empty">
          <Icon name="image" size={28} />
          <p className="tiny">
            {pickText(lang, "بنری در این جایگاه ثبت نشده. روی «بنر جدید» بزنید.", "No banners in this slot yet.", "Banner yok.")}
          </p>
        </div>
      )}
    </div>
  );
}
