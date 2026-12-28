"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { fmtNum, pickText, pickTri } from "@/lib/i18n";
import { imgUrl } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { ProductCard } from "@/components/ProductCard";
import { ScrollRail } from "@/components/ScrollRail";

export default function CollectionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { lang, getCollection, products, stories, openLooks } = useTiffany();

  const id = typeof params?.id === "string" ? decodeURIComponent(params.id) : "";
  const c = getCollection(id);

  if (!c) {
    return (
      <div className="empty" style={{ paddingTop: 120 }}>
        <Icon name="search" size={32} />
        <h3>{pickText(lang, "همچین کالکشنی نداریم", "No such collection", "Koleksiyon bulunamadı")}</h3>
        <div style={{ height: 14 }} />
        <Link className="btn btn-line btn-s" href="/shop">
          {pickText(lang, "دیدن همه", "Shop everything", "Hepsini gör")}
        </Link>
      </div>
    );
  }

  const items = products.filter((p) => p.col === c.id);
  const looks = stories.filter((l) => l.col === c.id);

  return (
    <article className="col-page" style={{ ["--dot" as string]: c.accent }}>
      <button
        className="pdp-back"
        type="button"
        aria-label={pickText(lang, "برگشت", "Back", "Geri")}
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
      >
        <Icon name="chev" size={20} cls="back-ico" />
      </button>

      <div className="col-hero">
        <span className="shot full-colour col-hero-img">
          <img
            src={imgUrl(c.img, 480)}
            srcSet={`${imgUrl(c.img, 480)} 480w, ${imgUrl(c.img, 960)} 960w`}
            sizes="(min-width: 900px) 520px, 100vw"
            alt={c.name}
            fetchPriority="high"
            decoding="async"
            width={480}
            height={640}
          />
        </span>

        <header className="col-hero-body wrap">
          <p className="eyebrow">{pickTri(lang, c.season)}</p>
          <h1 className="display" dir="ltr" style={{ fontSize: "clamp(36px, 7vw, 54px)", margin: "10px 0 14px", textAlign: "start" }}>
            {c.name}
          </h1>
          <p className="lede" style={{ fontSize: 15.5, color: "var(--ink-2)" }}>{pickTri(lang, c.lede)}</p>
          <div style={{ height: 10 }} />
          <p className="lede">{pickTri(lang, c.body)}</p>
          <div style={{ height: 20 }} />
          <div className="ed-hero-acts">
            <a href="#pieces" className="btn btn-ink btn-s">
              {pickText(lang, `دیدن ${fmtNum(lang, items.length)} کالا`, `View ${fmtNum(lang, items.length)} pieces`, `${fmtNum(lang, items.length)} parça`)}
            </a>
            {looks.length > 0 && (
              <button type="button" className="btn btn-line btn-s" onClick={() => openLooks(0)}>
                {pickText(lang, "تماشای استوری‌ها", "Watch stories", "Hikâyeleri izle")}
              </button>
            )}
          </div>
        </header>
      </div>

      {looks.length > 0 && (
        <section className="sec home-sec">
          <ScrollRail
            title={pickText(lang, "توی این استوری‌ها", "Shot in", "Bu hikâyelerde")}
            railClassName="looks-strip"
          >
            {looks.map((l, idx) => (
              <button key={l.id} type="button" className="look-tile" onClick={() => openLooks(idx)}>
                <figure style={{ margin: 0 }}>
                  <span className="shot full-colour">
                    <img
                      src={imgUrl(l.img, 720)}
                      srcSet={`${imgUrl(l.img, 720)} 720w, ${imgUrl(l.img, 1080)} 1080w`}
                      sizes="200px"
                      alt={pickTri(lang, l.title)}
                      loading="lazy"
                      decoding="async"
                      width={720}
                      height={1280}
                    />
                  </span>
                  <figcaption>{pickTri(lang, l.title)}</figcaption>
                </figure>
              </button>
            ))}
          </ScrollRail>
        </section>
      )}

      <section id="pieces" className="sec page-wide">
        <div className="sec-head">
          <h2 className="serif">{pickText(lang, "کالاها", "The pieces", "Parçalar")}</h2>
          <span className="tiny">{fmtNum(lang, items.length)}</span>
        </div>
        <div className="grid-p">
          {items.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      </section>

      <div style={{ height: 48 }} />
    </article>
  );
}
