"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { discountPercent, imgUrl, soldOutAll, type BannerDTO, type ProductDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { ScrollRail } from "@/components/ScrollRail";
import { SiteFooter } from "@/components/SiteFooter";

const FALLBACK_HERO: BannerDTO[] = [
  { id: -1, slot: "hero", title: "ارسال اکسپرس سوپرمارکت ولیعصر", img: "/assets/img/hero-express-1600.webp", href: "/shop", visible: true, sortOrder: 0 },
  { id: -2, slot: "hero", title: "شگفت‌انگیزهای امروز ولیعصر", img: "/assets/img/hero-amazing-1600.webp", href: "/shop?amazing=true", visible: true, sortOrder: 1 },
  { id: -3, slot: "hero", title: "سبد اقتصادی خانواده", img: "/assets/img/hero-pantry-1600.webp", href: "/shop?c=pantry", visible: true, sortOrder: 2 },
];

const FALLBACK_PROMO_TOP: BannerDTO[] = [
  { id: -11, slot: "promo_top", title: "لبنیات و پنیر تازه", img: "/assets/img/promo-dairy.webp", href: "/shop?c=dairy", visible: true, sortOrder: 0 },
  { id: -12, slot: "promo_top", title: "میوه و سبزیجات دست‌چین", img: "/assets/img/promo-produce.webp", href: "/shop?c=produce", visible: true, sortOrder: 1 },
  { id: -13, slot: "promo_top", title: "خواربار و روغن", img: "/assets/img/promo-pantry.webp", href: "/shop?c=pantry", visible: true, sortOrder: 2 },
  { id: -14, slot: "promo_top", title: "شوینده و بهداشتی", img: "/assets/img/promo-home.webp", href: "/shop?c=homecare", visible: true, sortOrder: 3 },
];

const FALLBACK_PROMO_BOTTOM: BannerDTO[] = [
  { id: -21, slot: "promo_bottom", title: "پروتئینی و تخم‌مرغ", img: "/assets/img/promo-protein.webp", href: "/shop?c=protein", visible: true, sortOrder: 0 },
  { id: -22, slot: "promo_bottom", title: "نان و صبحانه", img: "/assets/img/promo-bakery.webp", href: "/shop?c=bakery", visible: true, sortOrder: 1 },
  { id: -23, slot: "promo_bottom", title: "نوشیدنی، چای و قهوه", img: "/assets/img/promo-drinks.webp", href: "/shop?c=drinks", visible: true, sortOrder: 2 },
  { id: -24, slot: "promo_bottom", title: "تنقلات و آجیل تازه", img: "/assets/img/promo-snacks.webp", href: "/shop?c=snacks", visible: true, sortOrder: 3 },
];

const CAT_ICONS: Record<string, string> = {
  dairy: "/assets/img/sm-milk-kalleh-480.webp",
  produce: "/assets/img/sm-apple-red-480.webp",
  bakery: "/assets/img/sm-toast-grain-480.webp",
  protein: "/assets/img/sm-eggs-20-480.webp",
  pantry: "/assets/img/sm-oil-sunflower-480.webp",
  drinks: "/assets/img/sm-orange-juice-480.webp",
  snacks: "/assets/img/sm-pistachio-480.webp",
  homecare: "/assets/img/sm-dish-liquid-480.webp",
};

function storyThumbSrc(imgBase: string): string {
  if (!imgBase) return "/assets/img/sm-milk-kalleh-480.webp";
  if (imgBase.startsWith("/assets/img/st-")) return `${imgBase}-thumb.webp`;
  return imgUrl(imgBase, 720);
}

function ShelfCard({ p, variant = "shelf" }: { p: ProductDTO; variant?: "amazing" | "express" | "shelf" }) {
  const { lang, getProductQty, setProductQty, toast } = useTiffany();
  const out = soldOutAll(p);
  const pct = discountPercent(p.price, p.comparePrice);
  const qty = getProductQty(p.id);
  const name = pickTri(lang, p.name);

  return (
    <article className={`dk-s-card dk-s-card--${variant}${out ? " is-out" : ""}`}>
      <div className="dk-s-media-wrap">
        <Link href={`/p/${p.id}`} className="dk-s-media">
          <img src={imgUrl(p.images[0] || "", 480)} alt={name} loading="lazy" width={160} height={160} />
        </Link>
        {!out && (
          qty > 0 ? (
            <div className="dk-s-stepper">
              <button type="button" aria-label="Increase" onClick={() => setProductQty(p, qty + 1)}>
                <Icon name="plus" size={13} />
              </button>
              <b>{fmtNum(lang, qty)}</b>
              <button type="button" aria-label="Decrease" onClick={() => setProductQty(p, qty - 1)}>
                <Icon name={qty === 1 ? "trash" : "minus"} size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="dk-s-add"
              aria-label={pickText(lang, "افزودن به سبد", "Add", "Ekle")}
              onClick={() => {
                setProductQty(p, 1);
                toast(pickText(lang, `${name} به سبد اضافه شد`, `Added ${name}`, `${name} eklendi`));
              }}
            >
              <Icon name="plus" size={16} />
            </button>
          )
        )}
      </div>

      <Link href={`/p/${p.id}`} className="dk-s-title">
        {name}
      </Link>

      <div className="dk-s-meta">
        <span>{p.unit || p.brand}</span>
        {(p.reviewCount ?? 0) > 0 && (
          <span className="dk-s-rate">
            <Icon name="starFill" size={11} />
            <span>{fmtNum(lang, p.avgRating ?? 0)}</span>
          </span>
        )}
      </div>

      <div className="dk-s-price-row">
        {pct > 0 ? (
          <span className="dk-s-pct" dir="ltr">{fmtNum(lang, pct)}٪</span>
        ) : (
          <span />
        )}
        <div className="dk-s-prices">
          <b className="dk-s-now">{fmtToman(lang, p.price)}</b>
          {pct > 0 && p.comparePrice ? (
            <span className="dk-s-old">{fmtNum(lang, p.comparePrice)}</span>
          ) : (
            <span className="dk-s-old dk-s-old--empty">&nbsp;</span>
          )}
        </div>
      </div>
    </article>
  );
}

export default function HomePage() {
  const { lang, dir, settings, categories, products, stories, banners, openLooks } = useTiffany();
  const [slideIdx, setSlideIdx] = useState(0);
  const amazingTrackRef = useRef<HTMLDivElement>(null);

  const dbHero = banners.filter((b) => b.slot === "hero");
  const dbPromoTop = banners.filter((b) => b.slot === "promo_top");
  const dbPromoBottom = banners.filter((b) => b.slot === "promo_bottom");

  const heroSlides = dbHero.length ? dbHero : FALLBACK_HERO;
  const promoTop = dbPromoTop.length ? dbPromoTop : FALLBACK_PROMO_TOP;
  const promoBottom = dbPromoBottom.length ? dbPromoBottom : FALLBACK_PROMO_BOTTOM;

  useEffect(() => {
    if (slideIdx >= heroSlides.length) setSlideIdx(0);
  }, [heroSlides.length, slideIdx]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [heroSlides.length]);

  const [countdown, setCountdown] = useState({ h: 6, m: 24, s: 15 });
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      const diff = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
      setCountdown({
        h: Math.floor(diff / 3600),
        m: Math.floor((diff % 3600) / 60),
        s: diff % 60,
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const pad2 = (n: number) => String(n).padStart(2, "0");

  const amazingProducts = products.filter((p) => p.isAmazing || (p.comparePrice && p.comparePrice > p.price)).slice(0, 12);
  const expressProducts = products.filter((p) => ["dairy", "produce", "bakery", "protein"].includes(p.cat)).slice(0, 12);
  const pantryShelf = products.filter((p) => ["pantry", "drinks", "snacks", "homecare"].includes(p.cat)).slice(0, 12);

  const slideAmazing = (direction: "prev" | "next") => {
    const el = amazingTrackRef.current;
    if (!el) return;
    const step = 360;
    const delta = dir === "rtl" ? (direction === "next" ? -step : step) : direction === "next" ? step : -step;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const activeHero = heroSlides[slideIdx] || heroSlides[0];

  return (
    <div className="dk-page">
      {/* 1. 100% PURE-IMAGE FULL-WIDTH HERO SLIDER (Managed from /admin/banners) */}
      {activeHero && (
        <section className="dk-hero-bleed">
          <div className="dk-hero-slider">
            <Link
              href={activeHero.href || "/shop"}
              className="dk-hero-link"
              aria-label={activeHero.title || "Banner"}
            >
              <img
                key={activeHero.id}
                src={activeHero.img}
                alt={activeHero.title || ""}
                className="dk-hero-bg"
              />
            </Link>

            {heroSlides.length > 1 && (
              <>
                <div className="dk-hero-nav">
                  <button
                    type="button"
                    className="dk-hero-arrow"
                    aria-label="Previous slide"
                    onClick={() => setSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)}
                  >
                    <Icon name="chev" size={17} cls="back-ico" />
                  </button>
                  <button
                    type="button"
                    className="dk-hero-arrow"
                    aria-label="Next slide"
                    onClick={() => setSlideIdx((prev) => (prev + 1) % heroSlides.length)}
                  >
                    <Icon name="chevL" size={17} cls="chev" />
                  </button>
                </div>

                <div className="dk-hero-dots" aria-label="Slides">
                  {heroSlides.map((sl, i) => (
                    <button
                      key={sl.id}
                      type="button"
                      className={i === slideIdx ? "on" : undefined}
                      aria-label={`Slide ${i + 1}`}
                      onClick={() => setSlideIdx(i)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      <div className="dk-container dk-stack">
        {/* 2. MINIMAL CIRCULAR STORIES & QUICK ACCESS */}
        <section className="dk-circles-sec">
          <div className="dk-circles-row">
            {settings.enable_stories &&
              stories.map((st, idx) => (
                <button key={st.id} type="button" className="dk-circle-item" onClick={() => openLooks(idx)}>
                  <span className="dk-circle-ring">
                    <span className="dk-circle-inner">
                      <img src={storyThumbSrc(st.img)} alt={pickTri(lang, st.title)} loading="lazy" />
                    </span>
                  </span>
                  <span className="dk-circle-lbl">{pickTri(lang, st.title)}</span>
                </button>
              ))}

            <Link href="/shop?amazing=true" className="dk-circle-item">
              <span className="dk-circle-ring dk-circle-ring--plain">
                <span className="dk-circle-inner dk-circle-ico dk-circle-ico--brand">
                  <Icon name="tag" size={22} />
                </span>
              </span>
              <span className="dk-circle-lbl">{pickText(lang, "تخفیف‌های امروز", "Daily Deals", "Fırsatlar")}</span>
            </Link>

            <Link href="/orders" className="dk-circle-item">
              <span className="dk-circle-ring dk-circle-ring--plain">
                <span className="dk-circle-inner dk-circle-ico dk-circle-ico--navy">
                  <Icon name="truck" size={22} />
                </span>
              </span>
              <span className="dk-circle-lbl">{pickText(lang, "پیگیری فوری", "Track Order", "Takip")}</span>
            </Link>

            <Link href="/tickets" className="dk-circle-item">
              <span className="dk-circle-ring dk-circle-ring--plain">
                <span className="dk-circle-inner dk-circle-ico dk-circle-ico--amber">
                  <Icon name="headset" size={22} />
                </span>
              </span>
              <span className="dk-circle-lbl">{pickText(lang, "پشتیبانی سریع", "Support", "Destek")}</span>
            </Link>
          </div>
        </section>

        {/* 3. SIGNATURE DIGIKALA AMAZING OFFERS STRIP (Vibrant Red-Orange!) */}
        {amazingProducts.length > 0 && (
          <section className="dk-amz-shell">
            <button
              type="button"
              className="dk-amz-arrow dk-amz-arrow--prev"
              aria-label="Previous"
              onClick={() => slideAmazing("prev")}
            >
              <Icon name="chev" size={16} cls="back-ico" />
            </button>
            <button
              type="button"
              className="dk-amz-arrow dk-amz-arrow--next"
              aria-label="Next"
              onClick={() => slideAmazing("next")}
            >
              <Icon name="chevL" size={16} cls="chev" />
            </button>

            <div ref={amazingTrackRef} className="dk-amz-track">
              <div className="dk-amz-intro">
                <div className="dk-amz-pct-emblem">
                  <Icon name="tag" size={26} />
                </div>
                <h2>
                  {pickText(lang, "پیشنهاد\nشگفت‌انگیز", "Amazing\nOffers", "Süper\nFırsat")}
                </h2>
                <div className="dk-amz-timer" dir="ltr" aria-label="Countdown">
                  <span>{pad2(countdown.h)}</span>
                  <i>:</i>
                  <span>{pad2(countdown.m)}</span>
                  <i>:</i>
                  <span>{pad2(countdown.s)}</span>
                </div>
                <Link href="/shop?amazing=true" className="dk-amz-more">
                  <span>{pickText(lang, "مشاهده همه", "View all", "Tümü")}</span>
                  <Icon name="chevL" size={14} cls="chev" />
                </Link>
              </div>

              {amazingProducts.map((p) => (
                <ShelfCard key={p.id} p={p} variant="amazing" />
              ))}

              <Link href="/shop?amazing=true" className="dk-amz-end">
                <span className="dk-amz-end-ico">
                  <Icon name="chevL" size={20} cls="chev" />
                </span>
                <b>{pickText(lang, "مشاهده همه", "See all", "Tümü")}</b>
              </Link>
            </div>
          </section>
        )}

        {/* 4. 4-COLUMN PURE-IMAGE PROMO BANNERS ROW #1 (Managed from /admin/banners) */}
        {promoTop.length > 0 && (
          <section className="dk-quad-grid">
            {promoTop.map((b) => (
              <Link key={b.id} href={b.href || "/shop"} className="dk-quad-card" aria-label={b.title}>
                <img src={b.img} alt={b.title || ""} loading="lazy" />
              </Link>
            ))}
          </section>
        )}

        {/* 5. «تحویل فوری زیر ۴۵ دقیقه» EXPRESS SHELF */}
        {expressProducts.length > 0 && (
          <section className="dk-express-box">
            <div className="dk-express-head">
              <div className="dk-express-title">
                <span className="dk-express-pill">{pickText(lang, "فوری", "Express", "Hızlı")}</span>
                <h2>{pickText(lang, "تحویل زیر ۴۵ دقیقه در محدوده ولیعصر", "45-Min Express Delivery", "45 Dk Hızlı Teslimat")}</h2>
              </div>
              <Link href="/bag" className="dk-express-loc">
                <Icon name="pin" size={14} />
                <span>{pickText(lang, "انتخاب موقعیت روی نقشه", "Pin location on map", "Haritada konum seç")}</span>
                <Icon name="chevL" size={13} cls="chev" />
              </Link>
            </div>

            <ScrollRail railClassName="rail dk-shelf-rail">
              {expressProducts.map((p) => (
                <ShelfCard key={p.id} p={p} variant="express" />
              ))}
            </ScrollRail>
          </section>
        )}

        {/* 6. 4-COLUMN PURE-IMAGE PROMO BANNERS ROW #2 (Managed from /admin/banners) */}
        {promoBottom.length > 0 && (
          <section className="dk-quad-grid">
            {promoBottom.map((b) => (
              <Link key={b.id} href={b.href || "/shop"} className="dk-quad-card" aria-label={b.title}>
                <img src={b.img} alt={b.title || ""} loading="lazy" />
              </Link>
            ))}
          </section>
        )}

        {/* 7. BORDERED WHITE SHELF BOX */}
        {pantryShelf.length > 0 && (
          <section className="dk-white-shelf">
            <div className="dk-white-shelf-head">
              <div>
                <h2>{pickText(lang, "خواربار، نوشیدنی و شوینده‌های پرمصرف", "Pantry, Drinks & Home Care", "Temel Gıda & Temizlik")}</h2>
                <span className="tiny">{pickText(lang, "ارسال رایگان خریدهای بالای ۳۰۰ هزار تومان · پرداخت آنلاین یا درب منزل", "Free shipping over 300,000 Toman · Online or COD", "300k üzeri ücretsiz kargo")}</span>
              </div>
              <Link href="/shop?c=pantry" className="dk-shelf-more">
                <span>{pickText(lang, "مشاهده همه", "View all", "Tümü")}</span>
                <Icon name="chevL" size={14} cls="chev" />
              </Link>
            </div>

            <ScrollRail railClassName="rail dk-divided-rail">
              {pantryShelf.map((p) => (
                <ShelfCard key={p.id} p={p} variant="shelf" />
              ))}
            </ScrollRail>
          </section>
        )}

        {/* 8. BOTTOM CIRCULAR CATEGORIES (Dynamic from Admin category uploads!) */}
        {categories.length > 0 && (
          <section className="dk-bottom-cats">
            <h2 className="dk-bottom-cats-title">
              {pickText(lang, "خرید بر اساس دسته‌بندی", "Shop by Category", "Kategorilere Göre")}
            </h2>
            <div className="dk-cat-circles">
              {categories.map((c) => (
                <Link key={c.id} href={`/shop?c=${c.id}`} className="dk-cat-circle-card">
                  <span className="dk-cat-circle-img">
                    <img src={c.img ? imgUrl(c.img, 480) : (CAT_ICONS[c.id] || "/assets/img/sm-milk-kalleh-480.webp")} alt={pickTri(lang, c.name)} loading="lazy" />
                  </span>
                  <b>{pickTri(lang, c.name)}</b>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <SiteFooter />
    </div>
  );
}
