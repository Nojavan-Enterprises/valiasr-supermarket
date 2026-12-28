"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminDeleteCategoryApi,
  adminDeleteCollectionApi,
  adminDeleteProductApi,
  adminProductsApi,
  adminResetProductsApi,
  adminToggleProductApi,
  adminUploadCategoryPhotoApi,
  adminUploadPhotoApi,
  adminUpsertCategoryApi,
  adminUpsertCollectionApi,
  adminUpsertProductApi,
} from "@/lib/api";
import { fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import {
  discountPercent as calcDiscountPct,
  imgUrl,
  SUPERMARKET_UNITS,
  type CategoryDTO,
  type CollectionDTO,
  type Paginated,
  type ProductDTO,
} from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { CustomSelect } from "@/components/CustomSelect";
import { Icon } from "@/components/Icon";
import { Pagination } from "@/components/Pagination";

type CatalogTab = "products" | "categories" | "collections";

const UNIT_PRESETS = ["۱ عدد", "۵۰۰ گرم", "۱ کیلوگرم", "۱ لیتر", "۱ بسته", "۱ بطری"];
const DISCOUNT_CHIPS = [0, 5, 10, 15, 20, 25, 30];

function toAsciiDigits(str: string): string {
  return str
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/٫/g, ".");
}

function parseUnit(raw?: string): { amount: string; unitType: string } {
  const s = (raw || "۱ عدد").trim();
  // Check exact multi-word unit types first
  for (const u of SUPERMARKET_UNITS) {
    if (s === u.value) return { amount: "", unitType: u.value };
  }
  const m = s.match(/^([0-9۰-۹.٫]+)\s+(.+)$/);
  if (m) {
    const amt = toAsciiDigits(m[1]);
    const ut = m[2].trim();
    if (SUPERMARKET_UNITS.some((u) => u.value === ut)) {
      return { amount: amt, unitType: ut };
    }
  }
  return { amount: "1", unitType: "عدد" };
}

function formatUnit(amount: string, unitType: string): string {
  const cleanAmt = amount.trim();
  if (!cleanAmt || unitType.includes("عددی")) return unitType;
  return `${cleanAmt} ${unitType}`;
}

function ProductEditor({
  initial,
  onDone,
  onCancel,
}: {
  initial: ProductDTO | null;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const { lang, categories, collections, toast } = useTiffany();
  const parsedU = parseUnit(initial?.unit);

  const initialHasDiscount = Boolean(initial && initial.comparePrice && initial.comparePrice > initial.price);
  const initialBasePrice = initialHasDiscount ? initial!.comparePrice! : (initial?.price ?? 50000);
  const initialSalePrice = initial?.price ?? 50000;
  const initialDiscPct = initialHasDiscount
    ? calcDiscountPct(initialSalePrice, initialBasePrice)
    : (initial?.discountPercent ?? 0);

  const [nameFa, setNameFa] = useState(initial?.name.fa ?? "");
  const [nameEn, setNameEn] = useState(initial?.name.en ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [cat, setCat] = useState(initial?.cat ?? categories[0]?.id ?? "dairy");
  const [col, setCol] = useState(initial?.col ?? collections[0]?.id ?? "fresh-daily");

  // Unit & Quantity
  const [unitAmount, setUnitAmount] = useState(parsedU.amount);
  const [unitType, setUnitType] = useState(parsedU.unitType);

  // Per-Product Price & Individual Discount Engine
  const [basePrice, setBasePrice] = useState(String(initialBasePrice));
  const [discPct, setDiscPct] = useState(String(initialDiscPct));
  const [salePrice, setSalePrice] = useState(String(initialSalePrice));

  const [stockQty, setStockQty] = useState(String(initial?.stockQty ?? 50));
  const [isAmazing, setIsAmazing] = useState(Boolean(initial?.isAmazing));
  const [badge, setBadge] = useState<ProductDTO["badge"]>(initial?.badge ?? "");
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [noteFa, setNoteFa] = useState(initial?.note.fa ?? "");
  const [detailFa, setDetailFa] = useState(initial?.detail.fa ?? "");
  const [careFa, setCareFa] = useState(initial?.care.fa ?? "در جای خشک و خنک یا یخچال طبق برچسب کالا نگهداری شود.");

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const baseNum = Math.max(0, Number(basePrice.replace(/\D/g, "")) || 0);
  const pctNum = Math.min(90, Math.max(0, Number(discPct.replace(/\D/g, "")) || 0));
  const saleNum = Math.max(0, Number(salePrice.replace(/\D/g, "")) || 0);
  const savingsAmount = baseNum > saleNum ? baseNum - saleNum : 0;

  const onBaseChange = (raw: string) => {
    const clean = raw.replace(/\D/g, "");
    setBasePrice(clean);
    const b = Number(clean) || 0;
    const p = Math.min(90, Math.max(0, Number(discPct) || 0));
    setSalePrice(String(p > 0 ? Math.round((b * (100 - p)) / 100) : b));
  };

  const onPctChange = (raw: string) => {
    const clean = raw.replace(/\D/g, "");
    const p = Math.min(90, Math.max(0, Number(clean) || 0));
    setDiscPct(clean === "" ? "" : String(p));
    const b = Number(basePrice) || 0;
    setSalePrice(String(p > 0 ? Math.round((b * (100 - p)) / 100) : b));
  };

  const onSaleChange = (raw: string) => {
    const clean = raw.replace(/\D/g, "");
    setSalePrice(clean);
    const s = Number(clean) || 0;
    const b = Number(basePrice) || 0;
    if (b > s && s > 0) {
      setDiscPct(String(Math.round(((b - s) / b) * 100)));
    } else {
      setDiscPct("0");
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUploading(true);
    try {
      const res = await adminUploadPhotoApi(f);
      setImages((prev) => [res.base, ...prev]);
      toast(pickText(lang, "عکس کالا آپلود شد", "Photo uploaded", "Fotoğraf yüklendi"));
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameFa.trim() || saving) return;
    setSaving(true);
    const finalUnit = formatUnit(unitAmount, unitType);
    const finalSale = saleNum || baseNum;
    const finalCompare = baseNum > finalSale ? baseNum : 0;
    const finalPct = finalCompare > finalSale ? Math.round(((finalCompare - finalSale) / finalCompare) * 100) : 0;

    try {
      await adminUpsertProductApi({
        id: initial?.id,
        name: { fa: nameFa.trim(), en: nameEn.trim() || nameFa.trim(), tr: initial?.name.tr || nameEn.trim() || nameFa.trim() },
        cat,
        col,
        brand: brand.trim(),
        unit: finalUnit,
        price: finalSale,
        comparePrice: finalCompare,
        discountPercent: finalPct,
        stockQty: Math.max(0, Number(stockQty.replace(/\D/g, "")) || 0),
        isAmazing,
        badge,
        sizes: [finalUnit],
        soldout: [],
        images,
        fit: "true",
        colours: [{ hex: "#EA4C2B", fa: finalUnit, en: finalUnit, tr: finalUnit }],
        note: { fa: noteFa.trim(), en: initial?.note.en || noteFa.trim(), tr: initial?.note.tr || "" },
        detail: { fa: detailFa.trim(), en: initial?.detail.en || detailFa.trim(), tr: initial?.detail.tr || "" },
        fabric: { fa: `برند: ${brand.trim() || "سوپرمارکت ولیعصر"} · واحد: ${finalUnit}`, en: `${brand.trim()} · ${finalUnit}`, tr: "" },
        care: { fa: careFa.trim(), en: initial?.care.en || careFa.trim(), tr: initial?.care.tr || "" },
        visible: initial?.visible ?? true,
        sortOrder: initial?.sortOrder ?? 0,
      });
      await onDone();
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>
        {initial
          ? pickText(lang, "ویرایش کالای سوپرمارکت", "Edit Grocery Item", "Ürünü Düzenle")
          : pickText(lang, "افزودن کالای جدید", "Add New Grocery Item", "Yeni Ürün")}
      </h2>

      {/* Photos */}
      <div className="field" style={{ marginTop: 16 }}>
        <label>{pickText(lang, "تصاویر کالا (اولین تصویر به عنوان عکس اصلی نمایش داده می‌شود)", "Product Photos", "Fotoğraflar")}</label>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {images.map((im, idx) => (
            <div key={`${im}-${idx}`} className={`adm-img-tile${idx === 0 ? " is-cover" : ""}`}>
              <img src={imgUrl(im, 480)} alt="" />
              {idx > 0 && (
                <button
                  type="button"
                  className="adm-img-cover-btn"
                  onClick={() => setImages((prev) => [im, ...prev.filter((_, i) => i !== idx)])}
                >
                  {pickText(lang, "اصلی", "Cover", "Ana")}
                </button>
              )}
              <button
                type="button"
                className="adm-img-del"
                aria-label="Remove photo"
                onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
              >
                ×
              </button>
            </div>
          ))}
          <button type="button" className="btn btn-line btn-s" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Icon name="camera" size={15} />
            <span>{uploading ? "…" : pickText(lang, "آپلود عکس کالا", "Upload photo", "Yükle")}</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleUpload} />
        </div>
      </div>

      {/* Name & Brand */}
      <div className="field">
        <label>{pickText(lang, "نام کالا (فارسی)", "Product name (FA)", "Ürün adı")}</label>
        <input value={nameFa} required placeholder="مثلاً: شیر کم‌چرب بطری کاله" onChange={(e) => setNameFa(e.target.value)} />
      </div>

      <div className="field-row">
        <div className="field">
          <label>{pickText(lang, "برند کالا", "Brand", "Marka")}</label>
          <input value={brand} placeholder="کاله، طبیعت، صباح…" onChange={(e) => setBrand(e.target.value)} />
        </div>
        <div className="field">
          <label>{pickText(lang, "نام انگلیسی (اختیاری)", "English name", "İngilizce ad")}</label>
          <input dir="ltr" value={nameEn} placeholder="Kalleh Milk 1L" onChange={(e) => setNameEn(e.target.value)} />
        </div>
      </div>

      {/* Category & Collection (Custom Div Dropdowns) */}
      <div className="field-row">
        <div className="field">
          <label>{pickText(lang, "دسته‌بندی (قفسه)", "Category / Aisle", "Kategori")}</label>
          <CustomSelect
            value={cat}
            onChange={setCat}
            options={categories.map((c) => ({ value: c.id, label: pickTri(lang, c.name) }))}
          />
        </div>
        <div className="field">
          <label>{pickText(lang, "مجموعه نمایشی", "Collection", "Koleksiyon")}</label>
          <CustomSelect
            value={col}
            onChange={setCol}
            options={[
              { value: "", label: pickText(lang, "بدون مجموعه خاص", "None", "Yok") },
              ...collections.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </div>
      </div>

      {/* Supermarket Unit Selector (Amount + CustomSelect Unit Type + Quick Presets) */}
      <div className="adm-subbox">
        <p className="eyebrow" style={{ marginBottom: 10 }}>
          {pickText(lang, "واحد فروش و وزن / حجم کالا", "Unit & Package Size", "Birim ve Ağırlık")}
        </p>
        <div className="field-row">
          <div className="field" style={{ marginBottom: 0 }}>
            <label>{pickText(lang, "مقدار عددی", "Amount", "Miktar")}</label>
            <input
              dir="ltr"
              value={unitAmount}
              placeholder="1 / 400 / 1.8"
              onChange={(e) => setUnitAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>{pickText(lang, "نوع واحد", "Unit", "Birim")}</label>
            <CustomSelect
              value={unitType}
              onChange={setUnitType}
              options={SUPERMARKET_UNITS.map((u) => ({ value: u.value, label: u.label }))}
            />
          </div>
        </div>
        <div className="sizes" style={{ marginTop: 10 }}>
          {UNIT_PRESETS.map((preset) => {
            const pParsed = parseUnit(preset);
            const active = formatUnit(unitAmount, unitType) === formatUnit(pParsed.amount, pParsed.unitType);
            return (
              <button
                key={preset}
                type="button"
                className={`chip${active ? " on" : ""}`}
                onClick={() => {
                  setUnitAmount(pParsed.amount);
                  setUnitType(pParsed.unitType);
                }}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>

      {/* Individual Per-Product Pricing & Discount Calculator */}
      <div className="adm-subbox" style={{ marginTop: 14 }}>
        <p className="eyebrow" style={{ marginBottom: 10 }}>
          {pickText(lang, "قیمت‌گذاری و تخفیف اختصاصی این کالا", "Product Pricing & Individual Discount", "Fiyat ve İndirim")}
        </p>

        <div className="adm-price-grid">
          <div className="field" style={{ marginBottom: 0 }}>
            <label>{pickText(lang, "قیمت اصلی (تومان)", "Base price", "Normal fiyat")}</label>
            <input dir="ltr" inputMode="numeric" value={basePrice} onChange={(e) => onBaseChange(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>{pickText(lang, "تخفیف (%)", "Discount (%)", "İndirim (%)")}</label>
            <input dir="ltr" inputMode="numeric" value={discPct} placeholder="0" onChange={(e) => onPctChange(e.target.value)} />
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>{pickText(lang, "قیمت فروش نهایی", "Final price", "Satış fiyatı")}</label>
            <input dir="ltr" inputMode="numeric" value={salePrice} onChange={(e) => onSaleChange(e.target.value)} />
          </div>
        </div>

        <div className="sizes" style={{ marginTop: 10 }}>
          {DISCOUNT_CHIPS.map((d) => (
            <button
              key={d}
              type="button"
              className={`chip${pctNum === d ? " on" : ""}`}
              onClick={() => onPctChange(String(d))}
            >
              {d === 0 ? pickText(lang, "بدون تخفیف", "No discount", "İndirimsiz") : `${fmtNum(lang, d)}٪`}
            </button>
          ))}
        </div>

        {savingsAmount > 0 && (
          <div className="adm-disc-preview">
            <span className="pay-pill pay-pill--failed" dir="ltr">%{fmtNum(lang, pctNum)}</span>
            <span className="tiny">
              {pickText(
                lang,
                `قیمت خط‌خورده: ${fmtToman(lang, baseNum)} → فروش: ${fmtToman(lang, saleNum)} (سود مشتری: ${fmtToman(lang, savingsAmount)})`,
                `Was ${fmtToman(lang, baseNum)} → Now ${fmtToman(lang, saleNum)}`,
                `${fmtToman(lang, saleNum)}`
              )}
            </span>
          </div>
        )}
      </div>

      {/* Inventory, Badge & Amazing Toggle */}
      <div className="field-row" style={{ marginTop: 14 }}>
        <div className="field">
          <label>{pickText(lang, "موجودی انبار (تعداد)", "Stock quantity", "Stok")}</label>
          <input dir="ltr" inputMode="numeric" value={stockQty} onChange={(e) => setStockQty(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="field">
          <label>{pickText(lang, "برچسب کالا", "Label badge", "Rozet")}</label>
          <CustomSelect
            value={badge}
            onChange={(v) => setBadge(v as ProductDTO["badge"])}
            options={[
              { value: "", label: pickText(lang, "بدون برچسب", "None", "Yok") },
              { value: "new", label: pickText(lang, "تازه / تولید روز", "Fresh", "Taze") },
              { value: "bestseller", label: pickText(lang, "پرفروش", "Best seller", "Çok satan") },
              { value: "campaign", label: pickText(lang, "پیشنهاد ویژه", "Special offer", "Fırsat") },
              { value: "last", label: pickText(lang, "موجودی محدود", "Low stock", "Son ürünler") },
            ]}
          />
        </div>
      </div>

      <div className="tadm-toggle-line" style={{ marginBottom: 14 }}>
        <div>
          <b>{pickText(lang, "نمایش در نوار پیشنهاد شگفت‌انگیز", "Feature in Amazing Offers", "Süper Fırsatlara Ekle")}</b>
          <p className="tiny">{pickText(lang, "کالا در باکس نارنجی-قرمز بالای صفحه اصلی نمایش داده می‌شود.", "Shows in homepage Amazing Offers strip.", "Ana sayfa fırsatlarında görünür.")}</p>
        </div>
        <button type="button" className={`tadm-switch${isAmazing ? " on" : ""}`} onClick={() => setIsAmazing((v) => !v)}>
          <span />
        </button>
      </div>

      {/* Descriptions & Storage Conditions */}
      <div className="field">
        <label>{pickText(lang, "معرفی کوتاه کالا", "Short description", "Kısa açıklama")}</label>
        <input value={noteFa} placeholder="مثلاً: تولید روز، ارسال با زنجیره سرد" onChange={(e) => setNoteFa(e.target.value)} />
      </div>
      <div className="field-row">
        <div className="field">
          <label>{pickText(lang, "توضیحات تکمیلی", "Details", "Detaylar")}</label>
          <input value={detailFa} placeholder="ترکیبات یا ویژگی‌های محصول…" onChange={(e) => setDetailFa(e.target.value)} />
        </div>
        <div className="field">
          <label>{pickText(lang, "شرایط نگهداری", "Storage & care", "Saklama koşulları")}</label>
          <input value={careFa} onChange={(e) => setCareFa(e.target.value)} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
        <button type="button" className="btn btn-line" onClick={onCancel}>
          {pickText(lang, "انصراف", "Cancel", "İptal")}
        </button>
        <button type="submit" className="btn btn-val-primary" disabled={saving}>
          {saving ? "…" : pickText(lang, "ذخیره کالا", "Save item", "Kaydet")}
        </button>
      </div>
    </form>
  );
}

export default function AdminProductsPage() {
  const { lang, categories, collections, refreshCatalog, openSheet, closeSheet, toast } = useTiffany();
  const [tab, setTab] = useState<CatalogTab>("products");
  const [res, setRes] = useState<Paginated<ProductDTO> | null>(null);
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try {
      setRes(await adminProductsApi(page, 12, cat, q.trim()));
    } catch {}
  }, [page, cat, q]);

  useEffect(() => {
    const t = window.setTimeout(load, q ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [load, q]);

  const openEditor = (item: ProductDTO | null) => {
    openSheet({
      label: "Product editor",
      content: (
        <ProductEditor
          initial={item}
          onCancel={closeSheet}
          onDone={async () => {
            closeSheet();
            await load();
            await refreshCatalog();
            toast(pickText(lang, "کالا با موفقیت ذخیره شد", "Item saved", "Kaydedildi"));
          }}
        />
      ),
    });
  };

  const openCatEditor = (existing: CategoryDTO | null) => {
    const CatForm = () => {
      const [fa, setFa] = useState(existing?.name.fa ?? "");
      const [en, setEn] = useState(existing?.name.en ?? "");
      const [tr, setTr] = useState(existing?.name.tr ?? "");
      const [img, setImg] = useState(existing?.img ?? "");
      const [uploading, setUploading] = useState(false);
      const [saving, setSaving] = useState(false);
      const catFileRef = useRef<HTMLInputElement>(null);

      const handleCatUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setUploading(true);
        try {
          const up = await adminUploadCategoryPhotoApi(f);
          setImg(up.url);
          toast(pickText(lang, "عکس دسته‌بندی آپلود شد", "Category photo uploaded", "Fotoğraf yüklendi"));
        } catch (err) {
          toast(err instanceof Error ? err.message : "Upload failed");
        } finally {
          setUploading(false);
        }
      };

      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!fa.trim() || saving) return;
            setSaving(true);
            try {
              await adminUpsertCategoryApi({
                id: existing?.id,
                name: { fa: fa.trim(), en: en.trim() || fa.trim(), tr: tr.trim() || en.trim() || fa.trim() },
                img: img.trim(),
                sortOrder: existing?.sortOrder ?? categories.length,
              });
              await refreshCatalog();
              closeSheet();
              toast(pickText(lang, "دسته‌بندی ذخیره شد", "Category saved", "Kaydedildi"));
            } catch (err) {
              toast(err instanceof Error ? err.message : "Save failed");
            } finally {
              setSaving(false);
            }
          }}
        >
          <h2>{existing ? pickText(lang, "ویرایش دسته‌بندی", "Edit aisle", "Düzenle") : pickText(lang, "دسته‌بندی جدید", "New aisle", "Yeni kategori")}</h2>

          <div className="adm-cat-upload-row" style={{ marginTop: 16 }}>
            <div className="adm-cat-preview">
              {img ? <img src={imgUrl(img, 480)} alt={fa || "Category"} /> : <Icon name="camera" size={24} />}
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
              <span className="tiny">
                {pickText(lang, "تصویر دسته‌بندی (مربع ۴۸۰×۴۸۰ — نمایش دایره‌ای در صفحه اصلی)", "Category photo (480×480 WebP)", "Kategori görseli")}
              </span>
              <div className="tadm-acts">
                <button type="button" className="btn btn-val-primary btn-s" disabled={uploading} onClick={() => catFileRef.current?.click()}>
                  <Icon name="camera" size={15} />
                  <span>{uploading ? "…" : img ? pickText(lang, "تغییر عکس", "Replace", "Değiştir") : pickText(lang, "آپلود عکس", "Upload", "Yükle")}</span>
                </button>
                {img && (
                  <button type="button" className="btn btn-line btn-s" onClick={() => setImg("")}>
                    <Icon name="trash" size={14} />
                    <span>{pickText(lang, "حذف عکس", "Remove", "Kaldır")}</span>
                  </button>
                )}
              </div>
              <input ref={catFileRef} type="file" accept="image/*" hidden onChange={handleCatUpload} />
            </div>
          </div>

          <div className="field" style={{ marginTop: 16 }}>
            <label>{pickText(lang, "نام فارسی", "Persian name", "Farsça")}</label>
            <input value={fa} required onChange={(e) => setFa(e.target.value)} />
          </div>
          <div className="field-row">
            <div className="field">
              <label>English</label>
              <input dir="ltr" value={en} onChange={(e) => setEn(e.target.value)} />
            </div>
            <div className="field">
              <label>Türkçe</label>
              <input dir="ltr" value={tr} onChange={(e) => setTr(e.target.value)} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 16 }}>
            <button type="button" className="btn btn-line" onClick={closeSheet}>
              {pickText(lang, "انصراف", "Cancel", "İptal")}
            </button>
            <button type="submit" className="btn btn-val-primary" disabled={saving}>
              {saving ? "…" : pickText(lang, "ذخیره دسته‌بندی", "Save", "Kaydet")}
            </button>
          </div>
        </form>
      );
    };
    openSheet({ label: "Category", content: <CatForm /> });
  };

  const openColEditor = (existing: CollectionDTO | null) => {
    const ColForm = () => {
      const [name, setName] = useState(existing?.name ?? "");
      const [seasonFa, setSeasonFa] = useState(existing?.season.fa ?? "");
      const [ledeFa, setLedeFa] = useState(existing?.lede.fa ?? "");
      const [bodyFa, setBodyFa] = useState(existing?.body.fa ?? "");
      const [accent, setAccent] = useState(existing?.accent ?? "#EA4C2B");
      const [img, setImg] = useState(existing?.img ?? "/assets/img/col-amazing");
      const [uploading, setUploading] = useState(false);
      const colFileRef = useRef<HTMLInputElement>(null);
      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await adminUpsertCollectionApi({
              id: existing?.id,
              name: name.trim(),
              season: { fa: seasonFa.trim(), en: existing?.season.en || seasonFa.trim(), tr: existing?.season.tr || "" },
              lede: { fa: ledeFa.trim(), en: existing?.lede.en || ledeFa.trim(), tr: existing?.lede.tr || "" },
              body: { fa: bodyFa.trim(), en: existing?.body.en || bodyFa.trim(), tr: existing?.body.tr || "" },
              accent,
              accent2: existing?.accent2 ?? "#F59E0B",
              img,
              sortOrder: existing?.sortOrder ?? collections.length,
            });
            await refreshCatalog();
            closeSheet();
            toast(pickText(lang, "مجموعه ذخیره شد", "Collection saved", "Kaydedildi"));
          }}
        >
          <h2>{existing ? pickText(lang, "ویرایش مجموعه", "Edit collection", "Düzenle") : pickText(lang, "مجموعه جدید", "New collection", "Yeni koleksiyon")}</h2>
          <div className="adm-cat-upload-row" style={{ marginTop: 14, marginBottom: 14 }}>
            <div className="adm-cat-preview">
              {img ? <img src={imgUrl(img, 480)} alt="" /> : <Icon name="camera" size={22} />}
            </div>
            <div className="tadm-acts">
              <button type="button" className="btn btn-val-primary btn-s" disabled={uploading} onClick={() => colFileRef.current?.click()}>
                <Icon name="camera" size={15} />
                <span>{uploading ? "…" : pickText(lang, "آپلود / تغییر عکس", "Upload photo", "Yükle")}</span>
              </button>
              <input
                ref={colFileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  setUploading(true);
                  try {
                    const up = await adminUploadPhotoApi(f);
                    setImg(up.base);
                    toast(pickText(lang, "عکس مجموعه آپلود شد", "Uploaded", "Yüklendi"));
                  } catch {} finally {
                    setUploading(false);
                  }
                }}
              />
            </div>
          </div>
          <div className="field">
            <label>{pickText(lang, "عنوان مجموعه", "Collection title", "Başlık")}</label>
            <input value={name} required onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "زیرعنوان", "Subtitle", "Alt başlık")}</label>
              <input value={seasonFa} onChange={(e) => setSeasonFa(e.target.value)} />
            </div>
            <div className="field">
              <label>{pickText(lang, "رنگ شاخص", "Accent hex", "Renk")}</label>
              <input dir="ltr" value={accent} onChange={(e) => setAccent(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label>{pickText(lang, "توضیح کوتاه", "Lede", "Özet")}</label>
            <input value={ledeFa} onChange={(e) => setLedeFa(e.target.value)} />
          </div>
          <div className="field">
            <label>{pickText(lang, "توضیح کامل", "Description", "Açıklama")}</label>
            <textarea rows={2} value={bodyFa} onChange={(e) => setBodyFa(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-val-primary btn-block" style={{ marginTop: 12 }}>
            {pickText(lang, "ذخیره مجموعه", "Save", "Kaydet")}
          </button>
        </form>
      );
    };
    openSheet({ label: "Collection", content: <ColForm /> });
  };

  const list = res?.items ?? [];

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">
            {pickText(lang, "انبار و قفسه‌های سوپرمارکت", "Supermarket Catalog", "Katalog")}
            {res ? ` · ${fmtNum(lang, res.total)} کالا` : ""}
          </p>
          <h1>{pickText(lang, "کالاها، دسته‌بندی‌ها و مجموعه‌ها", "Catalog & Aisles", "Ürünler")}</h1>
        </div>
        <div className="tadm-acts">
          {tab === "products" && (
            <>
              <button
                type="button"
                className="btn btn-line btn-s"
                onClick={async () => {
                  await adminResetProductsApi();
                  await load();
                  await refreshCatalog();
                  toast(pickText(lang, "کالاهای پیش‌فرض بازیابی شدند", "Catalogue reset", "Sıfırlandı"));
                }}
              >
                {pickText(lang, "بازنشانی پیش‌فرض", "Reset seed", "Sıfırla")}
              </button>
              <button type="button" className="btn btn-val-primary btn-s" onClick={() => openEditor(null)}>
                <Icon name="plus" size={16} />
                <span>{pickText(lang, "کالای جدید", "New item", "Yeni ürün")}</span>
              </button>
            </>
          )}
          {tab === "categories" && (
            <button type="button" className="btn btn-val-primary btn-s" onClick={() => openCatEditor(null)}>
              <Icon name="plus" size={16} />
              <span>{pickText(lang, "دسته‌بندی جدید", "New aisle", "Yeni kategori")}</span>
            </button>
          )}
          {tab === "collections" && (
            <button type="button" className="btn btn-val-primary btn-s" onClick={() => openColEditor(null)}>
              <Icon name="plus" size={16} />
              <span>{pickText(lang, "مجموعه جدید", "New collection", "Yeni koleksiyon")}</span>
            </button>
          )}
        </div>
      </header>

      <div className="tadm-seg">
        <button type="button" className={tab === "products" ? "on" : undefined} onClick={() => setTab("products")}>
          {pickText(lang, "کالاها", "Products", "Ürünler")}
        </button>
        <button type="button" className={tab === "categories" ? "on" : undefined} onClick={() => setTab("categories")}>
          {pickText(lang, "دسته‌بندی‌ها", "Aisles", "Kategoriler")} ({fmtNum(lang, categories.length)})
        </button>
        <button type="button" className={tab === "collections" ? "on" : undefined} onClick={() => setTab("collections")}>
          {pickText(lang, "مجموعه‌ها", "Collections", "Koleksiyonlar")} ({fmtNum(lang, collections.length)})
        </button>
      </div>

      {tab === "products" && (
        <>
          <div className="tadm-toolbar">
            <div className="tadm-cats">
              <button type="button" className={`chip${cat === "all" ? " on" : ""}`} onClick={() => { setCat("all"); setPage(1); }}>
                {pickText(lang, "همه", "All", "Tümü")}
              </button>
              {categories.map((c) => (
                <button key={c.id} type="button" className={`chip${cat === c.id ? " on" : ""}`} onClick={() => { setCat(c.id); setPage(1); }}>
                  {pickTri(lang, c.name)}
                </button>
              ))}
            </div>
            <label className="tadm-search">
              <Icon name="search" size={17} />
              <input
                type="search"
                value={q}
                placeholder={pickText(lang, "جستجوی کالا یا برند…", "Search product or brand…", "Ürün ara…")}
                onChange={(e) => { setQ(e.target.value); setPage(1); }}
              />
            </label>
          </div>

          <div className="tadm-plist">
            {list.map((p) => {
              const pct = calcDiscountPct(p.price, p.comparePrice);
              const stock = p.stockQty ?? 0;
              return (
                <div key={p.id} className="tadm-row" style={{ opacity: p.visible ? 1 : 0.55 }}>
                  <div className="tadm-row-main">
                    <div className="tadm-pthumb">
                      {p.images[0] && <img src={imgUrl(p.images[0], 480)} alt="" />}
                    </div>
                    <div className="tadm-row-text">
                      <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        <b>{pickTri(lang, p.name)}</b>
                        {p.isAmazing && <span className="pay-pill pay-pill--failed">{pickText(lang, "شگفت‌انگیز", "Deal", "Fırsat")}</span>}
                        {pct > 0 && <span className="pay-pill pay-pill--failed" dir="ltr">%{fmtNum(lang, pct)} تخفیف</span>}
                      </div>
                      <span className="tiny">
                        <b style={{ color: "var(--ink)" }}>{fmtToman(lang, p.price)}</b>
                        {pct > 0 && p.comparePrice ? (
                          <span style={{ textDecoration: "line-through", marginInlineStart: 8, opacity: 0.65 }}>
                            {fmtNum(lang, p.comparePrice)}
                          </span>
                        ) : null}
                        {p.brand ? ` · ${p.brand}` : ""}
                      </span>
                      <div className="adm-prod-pills">
                        <span className="tadm-pill">{p.unit || "۱ عدد"}</span>
                        <span className={`pay-pill ${stock <= 0 ? "pay-pill--failed" : stock <= 10 ? "pay-pill--pending" : "pay-pill--paid"}`}>
                          {stock <= 0
                            ? pickText(lang, "ناموجود", "Out of stock", "Tükendi")
                            : pickText(lang, `موجودی: ${fmtNum(lang, stock)}`, `Stock: ${stock}`, `Stok: ${stock}`)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="tadm-acts" style={{ alignItems: "center" }}>
                    <button
                      type="button"
                      className={`tadm-switch${p.visible ? " on" : ""}`}
                      role="switch"
                      aria-checked={p.visible}
                      onClick={async () => {
                        await adminToggleProductApi(p.id);
                        await load();
                        await refreshCatalog();
                      }}
                    >
                      <span />
                    </button>
                    <button type="button" className="tadm-iconbtn" onClick={() => openEditor(p)} aria-label="Edit">
                      <Icon name="pencil" size={16} />
                    </button>
                    <button
                      type="button"
                      className="tadm-iconbtn"
                      aria-label="Delete"
                      onClick={async () => {
                        await adminDeleteProductApi(p.id);
                        await load();
                        await refreshCatalog();
                        toast(pickText(lang, "حذف شد", "Deleted", "Silindi"));
                      }}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {res && <Pagination page={res.page} pages={res.pages} total={res.total} onChange={setPage} />}
        </>
      )}

      {tab === "categories" && (
        <div className="tadm-plist">
          {categories.map((c) => (
            <div key={c.id} className="tadm-row">
              <div className="tadm-row-main">
                <div className="adm-cat-thumb">
                  {c.img ? <img src={imgUrl(c.img, 480)} alt={pickTri(lang, c.name)} /> : <Icon name="grid" size={18} />}
                </div>
                <div className="tadm-row-text">
                  <b>{pickTri(lang, c.name)}</b>
                  <span className="tiny" dir="ltr">{c.id} · {c.name.en}</span>
                </div>
              </div>
              <div className="tadm-acts">
                <button type="button" className="tadm-iconbtn" onClick={() => openCatEditor(c)}>
                  <Icon name="pencil" size={16} />
                </button>
                <button
                  type="button"
                  className="tadm-iconbtn"
                  onClick={async () => {
                    await adminDeleteCategoryApi(c.id);
                    await refreshCatalog();
                    toast(pickText(lang, "حذف شد", "Deleted", "Silindi"));
                  }}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "collections" && (
        <div className="tadm-plist">
          {collections.map((c) => (
            <div key={c.id} className="tadm-row">
              <div className="tadm-row-main">
                <div className="adm-cat-thumb">
                  {c.img ? <img src={imgUrl(c.img, 480)} alt={c.name} /> : <Icon name="tag" size={18} />}
                </div>
                <div className="tadm-row-text">
                  <b>{c.name}</b>
                  <span className="tiny">{pickTri(lang, c.season)} · {pickTri(lang, c.lede)}</span>
                </div>
              </div>
              <div className="tadm-acts">
                <button type="button" className="tadm-iconbtn" onClick={() => openColEditor(c)}>
                  <Icon name="pencil" size={16} />
                </button>
                <button
                  type="button"
                  className="tadm-iconbtn"
                  onClick={async () => {
                    await adminDeleteCollectionApi(c.id);
                    await refreshCatalog();
                    toast(pickText(lang, "حذف شد", "Deleted", "Silindi"));
                  }}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
