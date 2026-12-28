"use client";

import { useCallback, useEffect, useState } from "react";
import {
  adminDeleteReviewApi,
  adminReviewsApi,
  adminUpdateReviewApi,
  type AdminReviewsPage,
} from "@/lib/api";
import { fmtDate, fmtNum, pickText, pickTri } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";
import { Pagination } from "@/components/Pagination";
import { StarRating } from "@/components/StarRating";

type RevFilter = "all" | "pending" | "approved";

export default function AdminReviewsPage() {
  const { lang, toast } = useTiffany();
  const [data, setData] = useState<AdminReviewsPage | null>(null);
  const [status, setStatus] = useState<RevFilter>("all");
  const [page, setPage] = useState(1);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    try {
      setData(await adminReviewsApi(page, 12, status));
    } catch {}
  }, [page, status]);

  useEffect(() => {
    load();
  }, [load]);

  const list = data?.items ?? [];

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">
            {pickText(lang, "دیدگاه مشتریان", "Moderation", "Yorumlar")} · {fmtNum(lang, data?.total ?? 0)}
          </p>
          <h1>{pickText(lang, "مدیریت نظرات", "Reviews", "Yorum Yönetimi")}</h1>
        </div>
        <button type="button" className="btn btn-line btn-s" onClick={load}>
          <Icon name="refresh" size={16} />
          <span>{pickText(lang, "بروزرسانی", "Refresh", "Yenile")}</span>
        </button>
      </header>

      <div className="tadm-seg">
        {(["all", "pending", "approved"] as RevFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            className={status === f ? "on" : undefined}
            onClick={() => { setStatus(f); setPage(1); }}
          >
            {f === "all"
              ? pickText(lang, "همه", "All", "Tümü")
              : f === "pending"
                ? `${pickText(lang, "در انتظار تأیید", "Pending", "Bekleyen")} (${fmtNum(lang, data?.pending_count ?? 0)})`
                : pickText(lang, "تأییدشده", "Approved", "Onaylı")}
          </button>
        ))}
      </div>

      {list.length ? (
        <>
          <div className="tadm-grid">
            {list.map((r) => {
              const reply = replyDrafts[r.id] ?? r.admin_reply ?? "";
              return (
                <article key={r.id} className="tadm-card">
                  <div className="tadm-card-head">
                    <div>
                      <b>{r.author_name}</b>
                      <p className="tiny">
                        {r.product_name ? pickTri(lang, r.product_name) : r.product_id} · {fmtDate(lang, r.created_at)}
                      </p>
                    </div>
                    <StarRating value={r.rating} size={13} />
                  </div>

                  {r.title && <b style={{ fontSize: 14 }}>{r.title}</b>}
                  <p className="tadm-meta">{r.body}</p>

                  <div className="tadm-note-row">
                    <input
                      className="tadm-note-in"
                      value={reply}
                      placeholder={pickText(lang, "پاسخ رسمی سوپرمارکت ولیعصر به این نظر…", "Official supermarket reply…", "Yanıt yaz…")}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    />
                    {reply !== (r.admin_reply ?? "") && (
                      <button
                        type="button"
                        className="btn btn-ink btn-s"
                        onClick={async () => {
                          await adminUpdateReviewApi(r.id, { admin_reply: reply });
                          toast(pickText(lang, "پاسخ ثبت شد", "Reply saved", "Kaydedildi"));
                          load();
                        }}
                      >
                        {pickText(lang, "ثبت پاسخ", "Reply", "Yanıtla")}
                      </button>
                    )}
                  </div>

                  <div className="tadm-card-foot">
                    <span className={`pay-pill ${r.approved ? "pay-pill--paid" : "pay-pill--pending"}`}>
                      {r.approved ? pickText(lang, "منتشرشده", "Approved", "Yayında") : pickText(lang, "مخفی", "Pending", "Gizli")}
                    </span>
                    <div className="tadm-acts">
                      <button
                        type="button"
                        className="btn btn-line btn-s"
                        onClick={async () => {
                          await adminUpdateReviewApi(r.id, { approved: !r.approved });
                          toast(r.approved ? "Hidden" : "Approved");
                          load();
                        }}
                      >
                        {r.approved ? pickText(lang, "مخفی کردن", "Hide", "Gizle") : pickText(lang, "تأیید و انتشار", "Approve", "Onayla")}
                      </button>
                      <button
                        type="button"
                        className="tadm-iconbtn"
                        aria-label="Delete"
                        onClick={async () => {
                          await adminDeleteReviewApi(r.id);
                          toast(pickText(lang, "حذف شد", "Deleted", "Silindi"));
                          load();
                        }}
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {data && <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />}
        </>
      ) : (
        <div className="tadm-empty">
          <Icon name="message" size={28} />
          <p className="tiny">{pickText(lang, "نظری در این بخش نیست.", "No reviews found.", "Yorum yok.")}</p>
        </div>
      )}
    </div>
  );
}
