"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { discountPercent, imgUrl, soldOutAll } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { ProductCard } from "@/components/ProductCard";
import { ProductReviews } from "@/components/ProductReviews";
import { StarRating } from "@/components/StarRating";

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  const {
    lang,
    products,
    getProduct,
    getProductQty,
    setProductQty,
    isWished,
    toggleWish,
    toast,
  } = useTiffany();

  const id = typeof params?.id === "string" ? decodeURIComponent(params.id) : "";
  const p = getProduct(id);

  if (!p) {
    return (
      <div className="dk-container" style={{ paddingBlock: 72, textAlign: "center" }}>
        <h3>{pickText(lang, "کالا یافت نشد", "Product not found", "Ürün bulunamadı")}</h3>
        <div style={{ height: 14 }} />
        <Link className="btn btn-val-primary btn-s" href="/shop">
          {pickText(lang, "برگشت به فروشگاه", "Back to shop", "Mağazaya dön")}
        </Link>
      </div>
    );
  }

  const out = soldOutAll(p);
  const wished = isWished(p.id);
  const qty = getProductQty(p.id);
  const pct = discountPercent(p.price, p.comparePrice);
  const name = pickTri(lang, p.name);
  const related = products.filter((x) => x.id !== p.id && x.cat === p.cat).slice(0, 4);

  return (
    <div className="dk-container" style={{ paddingBlock: "22px 54px" }}>
      <nav className="dk-crumb" aria-label="Breadcrumb">
        <Link href="/">{pickText(lang, "سوپرمارکت ولیعصر", "Valiasr", "Ana sayfa")}</Link>
        <span>/</span>
        <Link href={`/shop?c=${p.cat}`}>{p.cat}</Link>
        <span>/</span>
        <span>{name}</span>
      </nav>

      <div className="dk-pdp-grid">
        {/* Image Frame */}
        <div className="dk-pdp-media">
          <img
            src={imgUrl(p.images[0] || "", 960)}
            alt={name}
            width={640}
            height={640}
          />
          {pct > 0 && !out && <span className="dk-badge dk-badge--sale"><bdi dir="ltr">%{fmtNum(lang, pct)}</bdi></span>}
        </div>

        {/* Center Info */}
        <div className="dk-pdp-info">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {p.brand && <span className="tadm-pill">{p.brand}</span>}
            {p.unit && <span className="tadm-pill">{p.unit}</span>}
            {p.isAmazing && <span className="pay-pill pay-pill--failed">{pickText(lang, "شگفت‌انگیز", "Amazing Deal", "Fırsat")}</span>}
          </div>

          <h1 className="dk-pdp-title">{name}</h1>

          {(p.reviewCount ?? 0) > 0 && (
            <a href="#reviews" className="dk-pdp-rate">
              <StarRating value={p.avgRating ?? 0} size={14} />
              <b>{fmtNum(lang, p.avgRating ?? 0)}</b>
              <span className="tiny">({fmtNum(lang, p.reviewCount ?? 0)} {pickText(lang, "دیدگاه", "reviews", "yorum")})</span>
            </a>
          )}

          {pickTri(lang, p.note) && <p className="lede" style={{ marginTop: 10 }}>{pickTri(lang, p.note)}</p>}

          <div className="dk-pdp-specs">
            <div>
              <span className="tiny">{pickText(lang, "برند", "Brand", "Marka")}</span>
              <b>{p.brand || "سوپرمارکت ولیعصر"}</b>
            </div>
            <div>
              <span className="tiny">{pickText(lang, "وزن / واحد", "Unit", "Birim")}</span>
              <b>{p.unit || "۱ عدد"}</b>
            </div>
            <div>
              <span className="tiny">{pickText(lang, "موجودی انبار", "Stock", "Stok")}</span>
              <b style={{ color: out ? "var(--c-sale)" : "var(--val-green)" }}>
                {out ? pickText(lang, "ناموجود", "Out of stock", "Yok") : pickText(lang, `موجود (${fmtNum(lang, p.stockQty ?? 50)} عدد)`, "In stock", "Stokta")}
              </b>
            </div>
            <div>
              <span className="tiny">{pickText(lang, "ارسال", "Delivery", "Teslimat")}</span>
              <b>{pickText(lang, "فوری زیر ۴۵ دقیقه", "Under 45 mins", "45 dk")}</b>
            </div>
          </div>

          {pickTri(lang, p.detail) && (
            <div className="dk-pdp-desc">
              <p className="eyebrow">{pickText(lang, "توضیحات کالا", "Details", "Detaylar")}</p>
              <p className="lede">{pickTri(lang, p.detail)}</p>
              {pickTri(lang, p.care) && <p className="tiny" style={{ marginTop: 8 }}>{pickTri(lang, p.care)}</p>}
            </div>
          )}
        </div>

        {/* Digikala Buy Box */}
        <aside className="dk-buybox">
          <div className="dk-buybox-seller">
            <Icon name="store" size={18} />
            <div>
              <b>{pickText(lang, "فروشنده: سوپرمارکت ولیعصر", "Sold by Valiasr Supermarket", "Satıcı: Valiasr")}</b>
              <span className="tiny">{pickText(lang, "تضمین تاریخ روز و اصالت کالا", "Freshness & quality guaranteed", "Tazelik garantisi")}</span>
            </div>
          </div>

          <div className="dk-buybox-perks">
            <p><Icon name="truck" size={15} /><span>{pickText(lang, "ارسال فوری زیر ۴۵ دقیقه", "45-min express courier", "45 dk teslimat")}</span></p>
            <p><Icon name="card" size={15} /><span>{pickText(lang, "پرداخت آنلاین زرین‌پال یا درب منزل", "Online ZarinPal or Cash on Delivery", "Online veya kapıda")}</span></p>
          </div>

          <div className="dk-buybox-price">
            {pct > 0 && p.comparePrice ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
                <span className="dk-price-old">{fmtNum(lang, p.comparePrice)}</span>
                <span className="dk-badge dk-badge--sale" style={{ position: "static" }} dir="ltr">%{fmtNum(lang, pct)}</span>
              </div>
            ) : null}
            <strong className="dk-buybox-now">{fmtToman(lang, p.price)}</strong>
          </div>

          {out ? (
            <button type="button" className="btn btn-line btn-block" disabled>
              {pickText(lang, "ناموجود", "Out of stock", "Tükendi")}
            </button>
          ) : qty > 0 ? (
            <div style={{ display: "grid", gap: 10 }}>
              <div className="dk-stepper dk-stepper--lg">
                <button type="button" onClick={() => setProductQty(p, qty + 1)}>
                  <Icon name="plus" size={16} />
                </button>
                <b>{fmtNum(lang, qty)} {pickText(lang, "عدد در سبد", "in cart", "sepette")}</b>
                <button type="button" onClick={() => setProductQty(p, qty - 1)}>
                  <Icon name={qty === 1 ? "trash" : "minus"} size={16} />
                </button>
              </div>
              <Link href="/bag" className="btn btn-val-primary btn-block">
                {pickText(lang, "مشاهده سبد و تسویه حساب", "Go to Cart & Checkout", "Sepete Git")}
              </Link>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-val-primary btn-block"
              onClick={() => {
                setProductQty(p, 1);
                toast(pickText(lang, "به سبد خرید اضافه شد", "Added to cart", "Sepete eklendi"));
              }}
            >
              <Icon name="bag" size={17} />
              <span>{pickText(lang, "افزودن به سبد خرید", "Add to cart", "Sepete ekle")}</span>
            </button>
          )}

          <button
            type="button"
            className={`btn btn-line btn-s btn-block${wished ? " on" : ""}`}
            style={{ marginTop: 10 }}
            onClick={() => {
              const on = toggleWish(p.id);
              toast(on ? pickText(lang, "ذخیره شد", "Saved", "Kaydedildi") : pickText(lang, "حذف شد", "Removed", "Kaldırıldı"));
            }}
          >
            <Icon name="heart" size={16} />
            <span>{wished ? pickText(lang, "ذخیره شده در علاقه‌مندی‌ها", "Saved", "Kaydedildi") : pickText(lang, "افزودن به علاقه‌مندی‌ها", "Save for later", "Kaydet")}</span>
          </button>
        </aside>
      </div>

      <ProductReviews productId={p.id} />

      {related.length > 0 && (
        <section className="dk-section" style={{ marginTop: 32 }}>
          <div className="dk-sec-head">
            <h2>{pickText(lang, "کالاهای مشابه", "Similar items", "Benzer ürünler")}</h2>
          </div>
          <div className="dk-grid-p">
            {related.map((item) => (
              <ProductCard key={item.id} p={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
