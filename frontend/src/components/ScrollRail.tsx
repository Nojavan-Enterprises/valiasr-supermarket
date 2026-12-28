"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

interface ScrollRailProps {
  title?: string;
  eyebrow?: string;
  action?: ReactNode;
  railClassName: string;
  children: ReactNode;
}

export function ScrollRail({
  title,
  eyebrow,
  action,
  railClassName,
  children,
}: ScrollRailProps) {
  const { lang, dir } = useTiffany();
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startLeft: 0,
    moved: false,
  });

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const kids = el.children;
    if (!kids.length) {
      setCanPrev(false);
      setCanNext(false);
      setProgress(0);
      return;
    }

    const box = el.getBoundingClientRect();
    const first = kids[0].getBoundingClientRect();
    const last = kids[kids.length - 1].getBoundingClientRect();
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);

    if (maxScroll <= 4) {
      setCanPrev(false);
      setCanNext(false);
      setProgress(100);
      return;
    }

    if (dir === "rtl") {
      setCanPrev(first.right > box.right + 6);
      setCanNext(last.left < box.left - 6);
    } else {
      setCanPrev(first.left < box.left - 6);
      setCanNext(last.right > box.right + 6);
    }

    const scrolled = Math.min(maxScroll, Math.abs(el.scrollLeft));
    setProgress(Math.round((scrolled / maxScroll) * 100));
  }, [dir]);

  useEffect(() => {
    measure();
    const t = window.setTimeout(measure, 180);
    window.addEventListener("resize", measure);
    const el = trackRef.current;
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (el && ro) ro.observe(el);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, [measure, children]);

  const slide = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    // In RTL, "next" moves visually to the left (-step), "prev" moves right (+step).
    const delta =
      dir === "rtl"
        ? direction === "next"
          ? -step
          : step
        : direction === "next"
          ? step
          : -step;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startLeft: el.scrollLeft,
      moved: false,
    };
    setDragging(true);
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const el = trackRef.current;
    if (!el) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 5) dragRef.current.moved = true;
    el.scrollLeft = dragRef.current.startLeft - dx;
  };

  const stopDrag = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setDragging(false);
    window.setTimeout(() => {
      dragRef.current.moved = false;
    }, 40);
  };

  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const showControls = canPrev || canNext;

  return (
    <div className="srail">
      {(title || eyebrow || action || showControls) && (
        <div className="sec-head srail-head">
          <div>
            {eyebrow && <p className="eyebrow" style={{ marginBottom: 4 }}>{eyebrow}</p>}
            {title && <h2 className="serif">{title}</h2>}
          </div>
          <div className="srail-right">
            {action}
            {showControls && (
              <div className="srail-arrows" aria-label={pickText(lang, "کنترل اسلایدر", "Slider controls", "Kaydırıcı")}>
                <button
                  type="button"
                  className="srail-btn"
                  disabled={!canPrev}
                  aria-label={pickText(lang, "قبلی", "Previous", "Önceki")}
                  onClick={() => slide("prev")}
                >
                  <Icon name="chev" size={16} cls="back-ico" />
                </button>
                <button
                  type="button"
                  className="srail-btn"
                  disabled={!canNext}
                  aria-label={pickText(lang, "بعدی", "Next", "Sonraki")}
                  onClick={() => slide("next")}
                >
                  <Icon name="chevL" size={16} cls="chev" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="srail-stage">
        {showControls && (
          <>
            <button
              type="button"
              className="srail-edge srail-edge--prev"
              disabled={!canPrev}
              aria-label={pickText(lang, "قبلی", "Previous", "Önceki")}
              onClick={() => slide("prev")}
            >
              <Icon name="chev" size={18} cls="back-ico" />
            </button>
            <button
              type="button"
              className="srail-edge srail-edge--next"
              disabled={!canNext}
              aria-label={pickText(lang, "بعدی", "Next", "Sonraki")}
              onClick={() => slide("next")}
            >
              <Icon name="chevL" size={18} cls="chev" />
            </button>
          </>
        )}

        <div
          ref={trackRef}
          className={`${railClassName}${dragging ? " is-dragging" : ""}`}
          onScroll={measure}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={stopDrag}
          onMouseLeave={stopDrag}
          onClickCapture={onClickCapture}
        >
          {children}
        </div>
      </div>

      {showControls && (
        <div className="srail-prog-wrap" aria-hidden="true">
          <div className="srail-prog">
            <span style={{ width: `${Math.max(16, progress)}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
