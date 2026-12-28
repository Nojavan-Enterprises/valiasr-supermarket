"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchProductsPageApi } from "@/lib/api";
import { fmtNum, pickText, pickTri } from "@/lib/i18n";
import type { Paginated, ProductDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { Pagination } from "@/components/Pagination";
import { ProductCard } from "@/components/ProductCard";

type SortMode = "new" | "low" | "high" | "rating";
const PER_PAGE = 12;

function ShopInner() {
  const sp = useSearchParams();
  const { lang, categories, products: fallbackProducts, openSheet, closeSheet } = useTiffany();

  const [cat, setCat] = useState(sp.get("c") || "all");
  const [amazingOnly, setAmazingOnly] = useState(sp.get("amazing") === "true");
  const [sort, setSort] = useState<SortMode>((sp.get("sort") as SortMode) || "new");
  const [query, setQuery] = useState(sp.get("q") || "");
  const [inStock, setInStock] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);

  const [res, setRes] = useState<Paginated<ProductDTO> | null>(null);
  const [loading, setLoading] = useState(false);

  // Sync URL query param changes (e.g. clicking category link in header)
  useEffect(() => {
    setCat(sp.get("c") || "all");
    setAmazingOnly(sp.get("amazing") === "true");
    if (sp.get("q") !== null) setQuery(sp.get("q") || "");
    setPage(1);
  }, [sp]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchProductsPageApi({
        page,
        limit: PER_PAGE,
        cat,
        q: query.trim(),
        sort,
        in_stock: inStock,
        amazing: amazingOnly,
        min_price: minPrice ? Number(minPrice) : undefined,
        max_price: maxPrice ? Number(maxPrice) : undefined,
      });
      setRes(data);
    } catch {
      setRes({
        items: fallbackProducts.slice((page - 1) * PER_PAGE, page * PER_PAGE),
        total: fallbackProducts.length,
        page,
        limit: PER_PAGE,
        pages: Math.max(1, Math.ceil(fallbackProducts.length / PER_PAGE)),
      });
    } finally {
      setLoading(false);
    }
  }, [page, cat, query, sort, inStock, amazingOnly, minPrice, maxPrice, fallbackProducts]);

  useEffect(() => {
    const t = window.setTimeout(load, query ? 200 : 0);
    return () => window.clearTimeout(t);
  }, [load, query]);

  const activeFilters = (amazingOnly ? 1 : 0) + (sort !== "new" ? 1 : 0) + (inStock ? 1 : 0) + (minPrice || maxPrice ? 1 : 0);

  const resetAll = () => {
    setCat("all");
    setAmazingOnly(false);
    setSort("new");
    setQuery("");
    setInStock(false);
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
  };

  const showFilterSheet = () => {
    const FilterForm = () => {
      const [fAmazing, setFAmazing] = useState(amazingOnly);
      const [fSort, setFSort] = useState<SortMode>(sort);
      const [fStock, setFStock] = useState(inStock);
      const [fMin, setFMin] = useState(minPrice);
      const [fMax, setFMax] = useState(maxPrice);

      const sorts: { id: SortMode; label: string }[] = [
        { id: "new", label: pickText(lang, "پیشنهاد ولیعصر", "Recommended", "Önerilen") },
        { id: "rating", label: pickText(lang, "بیشترین امتیاز", "Top rated", "En yüksek puan") },
        { id: "low", label: pickText(lang, "ارزان‌ترین", "Lowest price", "En düşük") },
        { id: "high", label: pickText(lang, "گران‌ترین", "Highest price", "En yüksek") },
      ];

      return (
        <>
          <h2>{pickText(lang, "فیلتر و مرتب‌سازی", "Filter & Sort", "Filtre & Sırala")}</h2>
          <p className="lede">
            {pickText(lang, "کالاهای سوپرمارکت رو بر اساس تخفیف، موجودی یا قیمت فیلتر کن.", "Filter groceries by deals, stock or price.", "Ürünleri filtrele.")}
          </p>

          <div className="tadm-toggle-line" style={{ marginTop: 16 }}>
            <b>{pickText(lang, "فقط تخفیف‌های شگفت‌انگیز", "Amazing deals only", "Sadece fırsatlar")}</b>
            <button type="button" className={`tadm-switch${fAmazing ? " on" : ""}`} onClick={() => setFAmazing((v) => !v)}>
              <span />
            </button>
          </div>

          <div className="tadm-toggle-line" style={{ marginTop: 10 }}>
            <b>{pickText(lang, "فقط کالاهای موجود", "In stock only", "Sadece stokta")}</b>
            <button type="button" className={`tadm-switch${fStock ? " on" : ""}`} onClick={() => setFStock((v) => !v)}>
              <span />
            </button>
          </div>

          <p className="eyebrow" style={{ margin: "20px 0 10px" }}>
            {pickText(lang, "بازه قیمت (تومان)", "Price range", "Fiyat aralığı")}
          </p>
          <div className="field-row">
            <div className="field">
              <input dir="ltr" inputMode="numeric" placeholder={pickText(lang, "از قیمت", "Min", "Min")} value={fMin} onChange={(e) => setFMin(e.target.value.replace(/\D/g, ""))} />
            </div>
            <div className="field">
              <input dir="ltr" inputMode="numeric" placeholder={pickText(lang, "تا قیمت", "Max", "Maks")} value={fMax} onChange={(e) => setFMax(e.target.value.replace(/\D/g, ""))} />
            </div>
          </div>

          <p className="eyebrow" style={{ margin: "12px 0 10px" }}>
            {pickText(lang, "مرتب‌سازی", "Sort by", "Sırala")}
          </p>
          <div className="sizes">
            {sorts.map((s) => (
              <button key={s.id} className={`chip${fSort === s.id ? " on" : ""}`} type="button" onClick={() => setFSort(s.id)}>
                {s.label}
              </button>
            ))}
          </div>

          <div style={{ height: 22 }} />
          <button
            className="btn btn-val-primary btn-block"
            type="button"
            onClick={() => {
              setAmazingOnly(fAmazing);
              setSort(fSort);
              setInStock(fStock);
              setMinPrice(fMin);
              setMaxPrice(fMax);
              setPage(1);
              closeSheet();
            }}
          >
            {pickText(lang, "اعمال فیلترها", "Apply filters", "Uygula")}
          </button>
          <div style={{ height: 8 }} />
          <button className="btn btn-quiet btn-block" type="button" onClick={() => { resetAll(); closeSheet(); }}>
            {pickText(lang, "پاک کردن همه", "Clear all", "Temizle")}
          </button>
        </>
      );
    };
    openSheet({ label: "Filter", content: <FilterForm /> });
  };

  const allCats = [{ id: "all", name: { fa: "همه کالاها", en: "All aisles", tr: "Tümü" } }, ...categories];
  const items = res?.items ?? [];

  return (
    <div className="dk-container" style={{ paddingBlock: "22px 54px" }}>
      <header className="shop-head">
        <div>
          <p className="eyebrow">
            {amazingOnly
              ? pickText(lang, "پیشنهاد شگفت‌انگیز ولیعصر", "Amazing Offers", "Fırsatlar")
              : pickText(lang, "قفسه‌های سوپرمارکت ولیعصر", "Valiasr Supermarket Aisles", "Market")}
            {res ? ` · ${fmtNum(lang, res.total)} کالا` : ""}
          </p>
          <h1 style={{ fontSize: "clamp(24px, 4vw, 32px)", marginTop: 4 }}>
            {amazingOnly ? pickText(lang, "شگفت‌انگیزها", "Amazing Deals", "Fırsatlar") : pickText(lang, "فروشگاه", "Shop", "Mağaza")}
          </h1>
        </div>

        <div className="shop-head-tools">
          <label className="shop-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              placeholder={pickText(lang, "جستجوی کالا یا برند…", "Search product or brand…", "Ara…")}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            />
            {query && (
              <button type="button" onClick={() => { setQuery(""); setPage(1); }} aria-label="Clear">
                <Icon name="close" size={14} />
              </button>
            )}
          </label>
          <button className={`chip${activeFilters ? " on" : ""}`} type="button" onClick={showFilterSheet}>
            <Icon name="sliders" size={14} />
            <span>
              {pickText(lang, "فیلتر", "Filter", "Filtre")}
              {activeFilters > 0 ? ` (${fmtNum(lang, activeFilters)})` : ""}
            </span>
          </button>
        </div>
      </header>

      <div className="dk-shop-cats">
        <button
          type="button"
          className={`chip${amazingOnly ? " on" : ""}`}
          onClick={() => { setAmazingOnly((v) => !v); setPage(1); }}
        >
          <Icon name="tag" size={13} />
          <span>{pickText(lang, "شگفت‌انگیز", "Deals", "Fırsat")}</span>
        </button>
        {allCats.map((c) => (
          <button
            key={c.id}
            className={`chip${cat === c.id ? " on" : ""}`}
            type="button"
            onClick={() => { setCat(c.id); setPage(1); }}
          >
            {pickTri(lang, c.name)}
          </button>
        ))}
      </div>

      {loading && !res ? (
        <div style={{ paddingBlock: 56, textAlign: "center" }}><p className="tiny">…</p></div>
      ) : items.length ? (
        <>
          <div className="dk-grid-p" style={{ marginTop: 20, opacity: loading ? 0.6 : 1, transition: "opacity .18s" }}>
            {items.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
          {res && <Pagination page={res.page} pages={res.pages} total={res.total} onChange={setPage} />}
        </>
      ) : (
        <div className="ord-empty" style={{ marginTop: 24 }}>
          <Icon name="search" size={28} />
          <h3>{pickText(lang, "کالایی با این فیلتر پیدا نشد", "No matching items", "Sonuç yok")}</h3>
          <div style={{ height: 14 }} />
          <button className="btn btn-line btn-s" type="button" onClick={resetAll}>
            {pickText(lang, "نمایش همه کالاها", "Show all items", "Tümünü göster")}
          </button>
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="dk-container" style={{ paddingBlock: 36 }} />}>
      <ShopInner />
    </Suspense>
  );
}
