"use client";

import Link from "next/link";
import { fmtNum, pickText } from "@/lib/i18n";
import type { ProductDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { ProductCard } from "@/components/ProductCard";

export default function SavedPage() {
  const { lang, wishlist, getProduct } = useTiffany();
  const items = wishlist.map((id) => getProduct(id)).filter((x): x is ProductDTO => Boolean(x));

  return (
    <div className="page-wide">
      <div className="wrap">
        <div className="topgap" />
        <header className="page-head">
          <h1 className="serif" style={{ fontSize: 30 }}>
            {pickText(lang, "ذخیره‌شده‌ها", "Saved", "Kaydedilenler")}
          </h1>
          {items.length > 0 && (
            <span className="tiny">
              {fmtNum(lang, items.length)} {pickText(lang, "کالا", "pieces", "parça")}
            </span>
          )}
        </header>
      </div>

      {items.length ? (
        <div className="grid-p">
          {items.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <Icon name="heart" size={32} />
          <h3>{pickText(lang, "هنوز چیزی ذخیره نکردی", "Nothing saved yet", "Henüz bir şey kaydetmedin")}</h3>
          <p className="lede">
            {pickText(
              lang,
              "با زدن قلب هر کالا، برای خریدهای بعدی همین‌جا ذخیره می‌شه.",
              "Tap the heart on any piece and it waits for you here.",
              "Bir parçanın kalbine dokun, seni burada beklesin."
            )}
          </p>
          <div style={{ height: 14 }} />
          <Link className="btn btn-ink btn-s" href="/shop">
            {pickText(lang, "یه سر به فروشگاه بزن", "Have a look around", "Mağazaya bir göz at")}
          </Link>
        </div>
      )}
      <div style={{ height: 34 }} />
    </div>
  );
}
