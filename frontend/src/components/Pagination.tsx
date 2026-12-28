"use client";

import { fmtNum, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

interface PaginationProps {
  page: number;
  pages: number;
  total?: number;
  onChange: (nextPage: number) => void;
  scrollTop?: boolean;
}

function buildRange(page: number, pages: number): Array<number | "dots"> {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: Array<number | "dots"> = [1];
  const left = Math.max(2, page - 1);
  const right = Math.min(pages - 1, page + 1);
  if (left > 2) out.push("dots");
  for (let i = left; i <= right; i++) out.push(i);
  if (right < pages - 1) out.push("dots");
  out.push(pages);
  return out;
}

export function Pagination({ page, pages, total, onChange, scrollTop = true }: PaginationProps) {
  const { lang } = useTiffany();
  if (pages <= 1) return null;

  const go = (n: number) => {
    if (n < 1 || n > pages || n === page) return;
    onChange(n);
    if (scrollTop && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const range = buildRange(page, pages);

  return (
    <nav className="pager" aria-label={pickText(lang, "صفحه‌بندی", "Pagination", "Sayfalama")}>
      <div className="pager-in">
        <button
          type="button"
          className="pager-btn"
          disabled={page <= 1}
          aria-label={pickText(lang, "صفحه قبلی", "Previous page", "Önceki sayfa")}
          onClick={() => go(page - 1)}
        >
          <Icon name="chev" size={15} cls="back-ico" />
        </button>

        {range.map((item, idx) =>
          item === "dots" ? (
            <span key={`d-${idx}`} className="pager-dots">…</span>
          ) : (
            <button
              key={item}
              type="button"
              className={`pager-num${item === page ? " on" : ""}`}
              aria-current={item === page ? "page" : undefined}
              onClick={() => go(item)}
            >
              {fmtNum(lang, item)}
            </button>
          )
        )}

        <button
          type="button"
          className="pager-btn"
          disabled={page >= pages}
          aria-label={pickText(lang, "صفحه بعدی", "Next page", "Sonraki sayfa")}
          onClick={() => go(page + 1)}
        >
          <Icon name="chevL" size={15} cls="chev" />
        </button>
      </div>

      {typeof total === "number" && (
        <span className="pager-meta">
          {pickText(
            lang,
            `صفحه ${fmtNum(lang, page)} از ${fmtNum(lang, pages)} (${fmtNum(lang, total)} مورد)`,
            `Page ${fmtNum(lang, page)} of ${fmtNum(lang, pages)} (${fmtNum(lang, total)} total)`,
            `Sayfa ${fmtNum(lang, page)} / ${fmtNum(lang, pages)} (${fmtNum(lang, total)})`
          )}
        </span>
      )}
    </nav>
  );
}
