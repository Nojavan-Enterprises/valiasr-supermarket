"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminDeleteStoryApi,
  adminProductsApi,
  adminResetStoriesApi,
  adminStoriesApi,
  adminToggleStoryApi,
  adminUploadStoryPhotoApi,
  adminUpsertStoryApi,
} from "@/lib/api";
import { fmtNum, pickText, pickTri } from "@/lib/i18n";
import { imgUrl, type ProductDTO, type StoryDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { CustomSelect } from "@/components/CustomSelect";
import { Icon } from "@/components/Icon";

function StoryEditor({
  initial,
  products,
  count,
  onDone,
  onCancel,
}: {
  initial: StoryDTO | null;
  products: ProductDTO[];
  count: number;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const { lang, collections, toast } = useTiffany();
  const [titleFa, setTitleFa] = useState(initial?.title.fa ?? "");
  const [titleEn, setTitleEn] = useState(initial?.title.en ?? "");
  const [titleTr, setTitleTr] = useState(initial?.title.tr ?? "");
  const [capFa, setCapFa] = useState(initial?.caption.fa ?? "پیشنهادهای تازه امروز سوپرمارکت ولیعصر");
  const [capEn, setCapEn] = useState(initial?.caption.en ?? "Fresh daily offers from Valiasr Supermarket");
  const [col, setCol] = useState(initial?.col ?? collections[0]?.id ?? "aw27");
  const [img, setImg] = useState(initial?.img ?? "/assets/img/aw27-look-1");
  const [items, setItems] = useState<string[]>(initial?.items ?? []);
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? count));
  const [prodQuery, setProdQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const toggleItem = (pid: string) => {
    setItems((prev) => (prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]));
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setUploading(true);
    try {
      const res = await adminUploadStoryPhotoApi(f);
      setImg(res.base);
      toast(pickText(lang, "تصویر استوری آپلود شد", "Story photo uploaded", "Hikâye görseli yüklendi"));
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleFa.trim() || !img.trim() || saving) return;
    setSaving(true);
    try {
      await adminUpsertStoryApi({
        id: initial?.id,
        col,
        img: img.trim(),
        title: {
          fa: titleFa.trim(),
          en: titleEn.trim() || titleFa.trim(),
          tr: titleTr.trim() || titleEn.trim() || titleFa.trim(),
        },
        caption: {
          fa: capFa.trim(),
          en: capEn.trim() || capFa.trim(),
          tr: initial?.caption.tr || capEn.trim() || capFa.trim(),
        },
        items,
        visible: initial?.visible ?? true,
        sortOrder: Number(sortOrder) || 0,
      });
      await onDone();
    } catch (e2) {
      toast(e2 instanceof Error ? e2.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const q = prodQuery.trim().toLowerCase();
  const filteredProds = products.filter(
    (p) => !q || `${p.name.fa} ${p.name.en} ${p.id}`.toLowerCase().includes(q)
  );

  return (
    <form onSubmit={handleSubmit}>
      <h2>
        {initial
          ? pickText(lang, "ویرایش استوری", "Edit story", "Hikâyeyi düzenle")
          : pickText(lang, "استوری جدید", "New story", "Yeni hikâye")}
      </h2>

      <div className="story-upload-row" style={{ marginTop: 16 }}>
        <div className="story-preview-thumb">
          {img && <img src={imgUrl(img, 720)} alt="" />}
        </div>
        <div style={{ flex: 1 }}>
          <p className="tiny" style={{ marginBottom: 8 }}>
            {pickText(lang, "تصویر عمودی (۹:۱۶) — ذخیره مستقیم روی سرور", "Vertical 9:16 photo — saved locally", "Dikey 9:16 görsel")}
          </p>
          <button type="button" className="btn btn-line btn-s" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Icon name="camera" size={15} />
            <span>{uploading ? "…" : pickText(lang, "آپلود تصویر استوری", "Upload photo", "Görsel yükle")}</span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleUpload} />
        </div>
      </div>

      <div className="field" style={{ marginTop: 16 }}>
        <label>{pickText(lang, "عنوان فارسی", "Persian title", "Farsça başlık")}</label>
        <input value={titleFa} required onChange={(e) => setTitleFa(e.target.value)} />
      </div>

      <div className="field-row">
        <div className="field">
          <label>English title</label>
          <input dir="ltr" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
        </div>
        <div className="field">
          <label>Türkçe başlık</label>
          <input dir="ltr" value={titleTr} onChange={(e) => setTitleTr(e.target.value)} />
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label>{pickText(lang, "کپشن فارسی", "Persian caption", "Açıklama (FA)")}</label>
          <input value={capFa} onChange={(e) => setCapFa(e.target.value)} />
        </div>
        <div className="field">
          <label>English caption</label>
          <input dir="ltr" value={capEn} onChange={(e) => setCapEn(e.target.value)} />
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label>{pickText(lang, "کالکشن", "Collection", "Koleksiyon")}</label>
          <CustomSelect
            value={col}
            onChange={setCol}
            options={[
              { value: "", label: pickText(lang, "بدون مجموعه خاص", "None", "Yok") },
              ...collections.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </div>
        <div className="field">
          <label>{pickText(lang, "ترتیب نمایش", "Sort order", "Sıra")}</label>
          <input dir="ltr" inputMode="numeric" value={sortOrder} onChange={(e) => setSortOrder(e.target.value.replace(/\D/g, ""))} />
        </div>
      </div>

      <div className="field">
        <label>
          {pickText(lang, "محصولات تگ‌شده توی این استوری", "Tagged pieces in this story", "Etiketli ürünler")} ({fmtNum(lang, items.length)})
        </label>
        <input
          type="search"
          placeholder={pickText(lang, "جستجوی محصول برای تگ کردن…", "Search products to tag…", "Ürün ara…")}
          value={prodQuery}
          onChange={(e) => setProdQuery(e.target.value)}
          style={{ marginBottom: 10 }}
        />
        <div className="story-picker">
          {filteredProds.map((p) => {
            const on = items.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`chip${on ? " on" : ""}`}
                onClick={() => toggleItem(p.id)}
              >
                {on && <Icon name="check" size={13} />}
                <span>{pickTri(lang, p.name)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
        <button type="button" className="btn btn-line" onClick={onCancel}>
          {pickText(lang, "انصراف", "Cancel", "İptal")}
        </button>
        <button type="submit" className="btn btn-val-primary" disabled={saving}>
          {saving ? "…" : pickText(lang, "ذخیره استوری", "Save story", "Kaydet")}
        </button>
      </div>
    </form>
  );
}

export default function AdminStoriesPage() {
  const { lang, refreshCatalog, openSheet, closeSheet, toast } = useTiffany();
  const [stories, setStories] = useState<StoryDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);

  const load = useCallback(async () => {
    try {
      const [st, pr] = await Promise.all([adminStoriesApi(), adminProductsApi(1, 100)]);
      setStories(st);
      setProducts(pr.items);
    } catch {}
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (story: StoryDTO | null) => {
    openSheet({
      label: "Story editor",
      content: (
        <StoryEditor
          initial={story}
          products={products}
          count={stories.length}
          onCancel={closeSheet}
          onDone={async () => {
            closeSheet();
            await load();
            await refreshCatalog();
            toast(pickText(lang, "استوری ذخیره شد", "Story saved", "Hikâye kaydedildi"));
          }}
        />
      ),
    });
  };

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">{pickText(lang, "استوری‌های سوپرمارکت", "Lookbook Stories", "Hikâyeler")} · {fmtNum(lang, stories.length)}</p>
          <h1>{pickText(lang, "مدیریت استوری‌ها", "Stories", "Hikâyeler")}</h1>
        </div>
        <div className="tadm-acts">
          <button
            type="button"
            className="btn btn-line btn-s"
            onClick={async () => {
              await adminResetStoriesApi();
              await load();
              await refreshCatalog();
              toast(pickText(lang, "استوری‌های پیش‌فرض بازیابی شد", "Stories reset to defaults", "Sıfırlandı"));
            }}
          >
            {pickText(lang, "بازنشانی پیش‌فرض", "Reset defaults", "Sıfırla")}
          </button>
          <button type="button" className="btn btn-val-primary btn-s" onClick={() => openEditor(null)}>
            <Icon name="plus" size={16} />
            <span>{pickText(lang, "استوری جدید", "New story", "Yeni hikâye")}</span>
          </button>
        </div>
      </header>

      <div className="tadm-stories-grid">
        {stories.map((st) => (
          <article key={st.id} className="tadm-story-card" style={{ opacity: st.visible !== false ? 1 : 0.55 }}>
            <div className="tadm-story-media">
              <img src={imgUrl(st.img, 720)} alt={pickTri(lang, st.title)} loading="lazy" />
              <span className="tadm-story-order" dir="ltr">#{fmtNum(lang, (st.sortOrder ?? 0) + 1)}</span>
            </div>
            <div className="tadm-story-body">
              <b>{pickTri(lang, st.title)}</b>
              <span className="tiny">
                {fmtNum(lang, st.items.length)} {pickText(lang, "کالای تگ‌شده", "tagged pieces", "ürün")}
                {st.col ? ` · ${st.col}` : ""}
              </span>
              <div className="tadm-story-foot">
                <button
                  type="button"
                  className={`tadm-switch${st.visible !== false ? " on" : ""}`}
                  role="switch"
                  aria-checked={st.visible !== false}
                  onClick={async () => {
                    await adminToggleStoryApi(st.id);
                    await load();
                    await refreshCatalog();
                  }}
                >
                  <span />
                </button>
                <div className="tadm-acts">
                  <button type="button" className="tadm-iconbtn" aria-label="Edit" onClick={() => openEditor(st)}>
                    <Icon name="pencil" size={15} />
                  </button>
                  <button
                    type="button"
                    className="tadm-iconbtn"
                    aria-label="Delete"
                    onClick={async () => {
                      await adminDeleteStoryApi(st.id);
                      await load();
                      await refreshCatalog();
                      toast(pickText(lang, "استوری حذف شد", "Story deleted", "Silindi"));
                    }}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
