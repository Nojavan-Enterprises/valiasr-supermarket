"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fmtNum, fmtToman, pickText, pickTri } from "@/lib/i18n";
import { imgUrl, type ProductDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

export function LookViewer() {
  const { lang, dir, settings, looksIndex, closeLooks, stories, getProduct } = useTiffany();
  const trackRef = useRef<HTMLDivElement>(null);
  const signRef = useRef<number>(1);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  const jumpTo = useCallback(
    (idx: number, smooth = true) => {
      const track = trackRef.current;
      if (!track || !stories.length) return;
      const clamped = Math.max(0, Math.min(stories.length - 1, idx));
      const left = signRef.current * Math.max(1, track.clientWidth) * clamped;
      track.scrollTo({ left, behavior: (smooth ? "smooth" : "instant") as ScrollBehavior });
      setActiveSlide(clamped);
    },
    [stories.length]
  );

  useEffect(() => {
    if (looksIndex !== null && stories.length > 0) {
      setMounted(true);
      document.body.classList.add("locked");
      const t = window.setTimeout(() => {
        const track = trackRef.current;
        if (track) {
          void track.getBoundingClientRect();
          track.scrollLeft = 1;
          signRef.current = track.scrollLeft > 0 ? 1 : -1;
          track.scrollLeft = 0;
          jumpTo(looksIndex, false);
          track.focus({ preventScroll: true });
        }
        setOpen(true);
      }, 22);
      return () => window.clearTimeout(t);
    } else {
      setOpen(false);
      document.body.classList.remove("locked");
      const t = window.setTimeout(() => setMounted(false), 320);
      return () => {
        window.clearTimeout(t);
        document.body.classList.remove("locked");
      };
    }
  }, [looksIndex, stories.length, jumpTo]);

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLooks();
      if (e.key === "ArrowRight") jumpTo(dir === "rtl" ? activeSlide - 1 : activeSlide + 1);
      if (e.key === "ArrowLeft") jumpTo(dir === "rtl" ? activeSlide + 1 : activeSlide - 1);
    };
    const onResize = () => jumpTo(activeSlide, false);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [mounted, closeLooks, jumpTo, activeSlide, dir]);

  if (!mounted) return <div className="viewer" id="viewer" />;

  const prevStory = activeSlide > 0 ? stories[activeSlide - 1] : null;
  const nextStory = activeSlide < stories.length - 1 ? stories[activeSlide + 1] : null;

  return (
    <div
      className={`viewer${open ? " open" : ""}`}
      id="viewer"
      role="dialog"
      aria-modal="true"
      aria-label={pickText(lang, "استوری‌ها", "Stories", "Hikâyeler")}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeLooks();
      }}
    >
      {/* Desktop Instagram Web top backdrop bar */}
      <div className="viewer-deskbar">
        <img className="viewer-desklogo" src="/assets/brand/valiasr-logo-dark.png" alt="سوپرمارکت ولیعصر" />
        <button
          className="viewer-deskclose"
          type="button"
          aria-label={pickText(lang, "بستن استوری‌ها", "Close stories", "Hikâyeleri kapat")}
          onClick={closeLooks}
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      {/* Centered Instagram Web stage: [Prev Peek] [Prev Btn] [9:16 Phone Frame] [Next Btn] [Next Peek] */}
      <div
        className="viewer-stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeLooks();
        }}
      >
        <div className="viewer-peek-slot">
          {prevStory && (
            <button
              type="button"
              className="viewer-peek"
              aria-label={pickTri(lang, prevStory.title)}
              onClick={() => jumpTo(activeSlide - 1)}
            >
              <img src={imgUrl(prevStory.img, 720)} alt="" loading="lazy" />
              <span className="viewer-peek-cap">{pickTri(lang, prevStory.title)}</span>
            </button>
          )}
        </div>

        {stories.length > 1 && (
          <button
            type="button"
            className="viewer-nav viewer-nav--prev"
            disabled={activeSlide <= 0}
            aria-label={pickText(lang, "استوری قبلی", "Previous story", "Önceki")}
            onClick={() => jumpTo(activeSlide - 1)}
          >
            <Icon name="chev" size={19} cls="back-ico" />
          </button>
        )}

        {/* Mobile 9:16 Phone Viewport (Full screen on mobile, centered 9:16 card on Desktop) */}
        <div className="viewer-phone">
          <div className="viewer-bars" aria-hidden="true">
            {stories.map((l, i) => (
              <i key={l.id} className={i <= activeSlide ? "on" : undefined} />
            ))}
          </div>

          <div className="viewer-head">
            <div className="viewer-head-brand">
              <span className="viewer-head-avatar" dir="ltr">
                {settings.brand_name.charAt(0)}
              </span>
              <span className="viewer-head-meta">
                <b dir="ltr">{settings.brand_name}</b>
                <small dir="ltr">
                  {fmtNum(lang, activeSlide + 1)} / {fmtNum(lang, stories.length)}
                </small>
              </span>
            </div>

            <button
              className="viewer-close"
              type="button"
              aria-label={pickText(lang, "بستن استوری‌ها", "Close stories", "Hikâyeleri kapat")}
              onClick={closeLooks}
            >
              <Icon name="close" size={18} />
            </button>
          </div>

          <div
            ref={trackRef}
            className="viewer-track"
            id="viewerTrack"
            tabIndex={-1}
            onScroll={(e) => {
              const el = e.currentTarget;
              const idx = Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth));
              if (idx !== activeSlide) setActiveSlide(idx);
            }}
          >
            {stories.map((l) => {
              const items = l.items.map((id) => getProduct(id)).filter((x): x is ProductDTO => Boolean(x));
              return (
                <section key={l.id} className="viewer-slide">
                  <img
                    src={imgUrl(l.img, 720)}
                    srcSet={`${imgUrl(l.img, 720)} 720w, ${imgUrl(l.img, 1080)} 1080w`}
                    sizes="(min-width: 900px) 460px, 100vw"
                    alt={pickTri(lang, l.title)}
                    decoding="async"
                    width={720}
                    height={1280}
                  />
                  <div className="viewer-cap">
                    <h3>{pickTri(lang, l.title)}</h3>
                    {pickTri(lang, l.caption) && <p>{pickTri(lang, l.caption)}</p>}
                    <div className="viewer-items">
                      {items.map((p) => (
                        <Link key={p.id} className="vitem" href={`/p/${p.id}`} onClick={closeLooks}>
                          <img
                            src={imgUrl(p.images[0] || "", 480)}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            width={34}
                            height={42}
                          />
                          <span>
                            <b>{pickTri(lang, p.name)}</b>
                            <span>{fmtToman(lang, p.price)}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {stories.length > 1 && (
          <button
            type="button"
            className="viewer-nav viewer-nav--next"
            disabled={activeSlide >= stories.length - 1}
            aria-label={pickText(lang, "استوری بعدی", "Next story", "Sonraki")}
            onClick={() => jumpTo(activeSlide + 1)}
          >
            <Icon name="chevL" size={19} cls="chev" />
          </button>
        )}

        <div className="viewer-peek-slot">
          {nextStory && (
            <button
              type="button"
              className="viewer-peek"
              aria-label={pickTri(lang, nextStory.title)}
              onClick={() => jumpTo(activeSlide + 1)}
            >
              <img src={imgUrl(nextStory.img, 720)} alt="" loading="lazy" />
              <span className="viewer-peek-cap">{pickTri(lang, nextStory.title)}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
