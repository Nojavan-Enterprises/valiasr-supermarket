"use client";

import { useEffect, useRef, useState } from "react";
import { useTiffany, type SheetPayload } from "@/context/TiffanyContext";

export function SheetRoot() {
  const { sheet, closeSheet } = useTiffany();
  const [rendered, setRendered] = useState<SheetPayload | null>(null);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sheet) {
      setRendered(sheet);
      document.body.classList.add("locked");
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") closeSheet();
      };
      document.addEventListener("keydown", onKey);
      return () => {
        document.removeEventListener("keydown", onKey);
      };
    } else {
      setOpen(false);
      document.body.classList.remove("locked");
      const t = window.setTimeout(() => setRendered(null), 380);
      return () => window.clearTimeout(t);
    }
  }, [sheet, closeSheet]);

  // Separate effect triggers ONLY after `rendered` mounts into DOM -> forces initial closed-state paint -> smoothly animates UP!
  useEffect(() => {
    if (!rendered || !sheet) return;
    let cancelled = false;
    const el = panelRef.current;
    if (el) {
      // Force synchronous reflow so browser commits the starting closed transform before transitioning
      void el.getBoundingClientRect();
    }
    const t = window.setTimeout(() => {
      if (!cancelled) setOpen(true);
    }, 18);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [rendered, sheet]);

  if (!rendered) return null;

  return (
    <div className={`sheet-root${open ? " open" : ""}`} id="sheetRoot">
      <div className="sheet-veil" onClick={closeSheet} />
      <div
        ref={panelRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={rendered.label || "Sheet"}
      >
        <div className="sheet-grip" onClick={closeSheet} />
        <div className="sheet-in">{rendered.content}</div>
      </div>
    </div>
  );
}
