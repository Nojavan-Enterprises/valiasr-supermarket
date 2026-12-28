"use client";

import Link from "next/link";
import { fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { discountPercent, imgUrl, soldOutAll, type ProductDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

export function ProductCard({ p }: { p: ProductDTO }) {
  const { lang, getProductQty, setProductQty, isWished, toggleWish, toast } = useTiffany();
  const wished = isWished(p.id);
  const out = soldOutAll(p);
  const pct = discountPercent(p.price, p.comparePrice);
  const qty = getProductQty(p.id);
  const name = pickTri(lang, p.name);
  const firstImg = p.images[0] || "";

  return (
    <article className={`dk-card${out ? " is-out" : ""}`}>
      <div className="dk-card-top">
        <Link href={`/p/${p.id}`} className="dk-card-media">
          <img
            src={imgUrl(firstImg, 480)}
            srcSet={`${imgUrl(firstImg, 480)} 480w, ${imgUrl(firstImg, 960)} 960w`}
            sizes="(max-width:620px) 44vw, 240px"
            alt={name}
            loading="lazy"
            decoding="async"
            width={480}
            height={480}
          />
        </Link>

        {out ? (
          <span className="dk-badge dk-badge--out">{pickText(lang, "ناموجود", "Out of stock", "Tükendi")}</span>
        ) : pct > 0 ? (
          <span className="dk-badge dk-badge--sale"><bdi dir="ltr">%{fmtNum(lang, pct)}</bdi></span>
        ) : p.badge === "new" ? (
          <span className="dk-badge dk-badge--new">{pickText(lang, "تازه", "Fresh", "Yeni")}</span>
        ) : null}

        <button
          className={`dk-wish${wished ? " on" : ""}`}
          type="button"
          aria-pressed={wished}
          aria-label={pickText(lang, `ذخیره ${name}`, `Save ${name}`, `${name} kaydet`)}
          onClick={() => {
            const added = toggleWish(p.id);
            toast(added ? pickText(lang, "به علاقه‌مندی‌ها اضافه شد", "Saved", "Kaydedildi") : pickText(lang, "حذف شد", "Removed", "Kaldırıldı"));
          }}
        >
          <Icon name="heart" size={16} />
        </button>
      </div>

      <div className="dk-card-body">
        <div className="dk-card-sub">
          <span>{[p.brand, p.unit].filter(Boolean).join(" · ")}</span>
          {(p.reviewCount ?? 0) > 0 && (
            <span className="dk-card-rate">
              <Icon name="starFill" size={12} />
              <b>{fmtNum(lang, p.avgRating ?? 0)}</b>
            </span>
          )}
        </div>

        <Link href={`/p/${p.id}`} className="dk-card-title">
          {name}
        </Link>

        <div className="dk-card-foot">
          <div className="dk-price-col">
            {pct > 0 && p.comparePrice ? (
              <span className="dk-price-old">{fmtNum(lang, p.comparePrice)}</span>
            ) : (
              <span className="dk-price-old dk-price-old--empty">&nbsp;</span>
            )}
            <b className="dk-price-now">{fmtToman(lang, p.price)}</b>
          </div>

          {!out && (
            qty > 0 ? (
              <div className="dk-stepper">
                <button
                  type="button"
                  aria-label="Increase"
                  onClick={() => setProductQty(p, qty + 1)}
                >
                  <Icon name="plus" size={14} />
                </button>
                <b>{fmtNum(lang, qty)}</b>
                <button
                  type="button"
                  aria-label="Decrease"
                  onClick={() => setProductQty(p, qty - 1)}
                >
                  <Icon name={qty === 1 ? "trash" : "minus"} size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="dk-add-btn"
                aria-label={pickText(lang, "افزودن به سبد", "Add to cart", "Sepete ekle")}
                onClick={() => {
                  setProductQty(p, 1);
                  toast(pickText(lang, `${name} به سبد اضافه شد`, `Added ${name}`, `${name} eklendi`));
                }}
              >
                <Icon name="plus" size={17} />
              </button>
            )
          )}
        </div>
      </div>
    </article>
  );
}
