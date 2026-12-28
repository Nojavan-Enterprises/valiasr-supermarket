"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  createReviewApi,
  deleteReviewApi,
  fetchProductReviewsApi,
  type ProductReviewsPage,
} from "@/lib/api";
import { fmtDate, fmtNum, pickText } from "@/lib/i18n";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";
import { Pagination } from "./Pagination";
import { StarRating } from "./StarRating";

export function ProductReviews({ productId }: { productId: string }) {
  const { lang, user, settings, toast } = useTiffany();
  const [data, setData] = useState<ProductReviewsPage | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (p = page) => {
    setLoading(true);
    try {
      setData(await fetchProductReviewsApi(productId, p, 6));
    } catch {
    } finally {
      setLoading(false);
    }
  }, [productId, page]);

  useEffect(() => {
    setPage(1);
  }, [productId]);

  useEffect(() => {
    load(page);
  }, [load, page]);

  if (!settings.enable_reviews) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || submitting) return;
    setSubmitting(true);
    try {
      const created = await createReviewApi(productId, {
        rating,
        title: title.trim(),
        body: body.trim(),
      });
      setTitle("");
      setBody("");
      setRating(5);
      toast(
        created.approved
          ? pickText(lang, "نظرت با موفقیت ثبت شد", "Review published", "Yorumun yayınlandı")
          : pickText(lang, "نظرت ثبت شد و پس از تأیید نمایش داده می‌شه", "Review submitted for approval", "Onay bekliyor")
      );
      setPage(1);
      await load(1);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to submit review");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rid: number) => {
    try {
      await deleteReviewApi(productId, rid);
      toast(pickText(lang, "نظر حذف شد", "Review deleted", "Yorum silindi"));
      await load(page);
    } catch {}
  };

  const total = data?.total ?? 0;
  const avg = data?.avg_rating ?? 0;
  const dist = data?.distribution ?? { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };

  return (
    <section className="sec page-wide wrap rev-section" id="reviews">
      <div className="rev-head">
        <div>
          <p className="eyebrow">{pickText(lang, "دیدگاه خریداران", "Customer Reviews", "Müşteri Yorumları")}</p>
          <h2 className="serif" style={{ fontSize: 28, marginTop: 4 }}>
            {pickText(lang, "نظرات و امتیازها", "Reviews & Ratings", "Yorumlar")}
          </h2>
        </div>
        <span className="tiny">
          {fmtNum(lang, total)} {pickText(lang, "دیدگاه", "reviews", "yorum")}
        </span>
      </div>

      <div className="rev-layout">
        {/* Left / Summary + Form */}
        <aside className="rev-aside">
          <div className="rev-summary-card">
            <div className="rev-score-row">
              <strong className="rev-score">{total ? fmtNum(lang, avg) : "—"}</strong>
              <div>
                <StarRating value={avg} size={16} />
                <p className="tiny" style={{ marginTop: 4 }}>
                  {total
                    ? pickText(lang, `بر اساس ${fmtNum(lang, total)} نظر`, `Based on ${fmtNum(lang, total)} reviews`, `${fmtNum(lang, total)} yorum`)
                    : pickText(lang, "اولین نفری باش که نظر می‌ده", "Be the first to review", "İlk yorumu sen yaz")}
                </p>
              </div>
            </div>

            <div className="rev-dist">
              {[5, 4, 3, 2, 1].map((n) => {
                const cnt = dist[String(n)] || 0;
                const pct = total ? Math.round((cnt / total) * 100) : 0;
                return (
                  <div key={n} className="rev-dist-row">
                    <span className="rev-dist-lbl" dir="ltr">{fmtNum(lang, n)} ★</span>
                    <div className="rev-dist-bar">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <span className="rev-dist-cnt">{fmtNum(lang, cnt)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rev-form-card">
            <h3 style={{ fontSize: 16, marginBottom: 12 }}>
              {pickText(lang, "دیدگاهت رو بنویس", "Write a review", "Yorum yaz")}
            </h3>
            {user ? (
              <form onSubmit={handleSubmit}>
                <div className="field">
                  <label>{pickText(lang, "امتیاز تو", "Your rating", "Puanın")}</label>
                  <StarRating value={rating} size={22} onChange={setRating} />
                </div>
                <div className="field">
                  <label>{pickText(lang, "عنوان کوتاه (اختیاری)", "Short title (optional)", "Başlık")}</label>
                  <input
                    value={title}
                    maxLength={120}
                    placeholder={pickText(lang, "مثلاً: تاریخ روز، تازه و بسته‌بندی عالی", "e.g. Great drape and stitch", "Örn: Harika kalıp")}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>{pickText(lang, "متن نظر", "Your comment", "Yorumun")}</label>
                  <textarea
                    rows={3}
                    required
                    minLength={2}
                    maxLength={1200}
                    value={body}
                    placeholder={pickText(lang, "تجربه‌ات از کیفیت، تازگی و زمان ارسال این کالا رو بنویس…", "Share notes on fit, fabric and finish…", "Kumaş ve beden hakkında deneyimini yaz…")}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-ink btn-block" disabled={submitting}>
                  {submitting ? "…" : pickText(lang, "ثبت دیدگاه", "Submit review", "Gönder")}
                </button>
              </form>
            ) : (
              <div>
                <p className="tiny" style={{ marginBottom: 14, lineHeight: 1.7 }}>
                  {pickText(
                    lang,
                    "برای ثبت نظر و امتیازدهی، وارد حساب کاربریت شو.",
                    "Sign in to your account to post a review.",
                    "Yorum yazmak için hesabına giriş yap."
                  )}
                </p>
                <Link href="/auth" className="btn btn-line btn-block">
                  {pickText(lang, "ورود / ثبت‌نام", "Sign in / Register", "Giriş yap")}
                </Link>
              </div>
            )}
          </div>
        </aside>

        {/* Right / Reviews List + Pagination */}
        <div className="rev-main">
          {loading && !data ? (
            <div className="rev-card"><p className="tiny">…</p></div>
          ) : data && data.items.length > 0 ? (
            <>
              <div className="rev-list">
                {data.items.map((r) => {
                  const canDel = user && (user.id === r.user_id || user.role === "admin");
                  return (
                    <article key={r.id} className="rev-card">
                      <div className="rev-card-head">
                        <div className="rev-author">
                          <div className="rev-avatar">
                            {r.author_avatar ? (
                              <img src={r.author_avatar} alt="" />
                            ) : (
                              (r.author_name || "U").trim().charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <b>{r.author_name}</b>
                              {r.verified_purchase && (
                                <span className="rev-verified">
                                  <Icon name="check" size={11} />
                                  <span>{pickText(lang, "خریدار تأییدشده", "Verified buyer", "Onaylı alıcı")}</span>
                                </span>
                              )}
                            </div>
                            <span className="tiny">{fmtDate(lang, r.created_at)}</span>
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <StarRating value={r.rating} size={13} />
                          {canDel && (
                            <button
                              type="button"
                              className="rev-del"
                              aria-label="Delete review"
                              onClick={() => handleDelete(r.id)}
                            >
                              <Icon name="trash" size={14} />
                            </button>
                          )}
                        </div>
                      </div>

                      {r.title && <h4 className="rev-title">{r.title}</h4>}
                      <p className="rev-body">{r.body}</p>

                      {r.admin_reply && (
                        <div className="rev-reply">
                          <span className="eyebrow">{settings.brand_full}</span>
                          <p>{r.admin_reply}</p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <Pagination
                page={data.page}
                pages={data.pages}
                total={data.total}
                scrollTop={false}
                onChange={(next) => setPage(next)}
              />
            </>
          ) : (
            <div className="ord-empty">
              <div className="ord-empty-ico">
                <Icon name="message" size={24} />
              </div>
              <h3>{pickText(lang, "هنوز دیدگاهی ثبت نشده", "No reviews yet", "Henüz yorum yok")}</h3>
              <p className="lede" style={{ maxWidth: 320 }}>
                {pickText(
                  lang,
                  "اگه این کالا رو خریدی، تجربه‌ات رو با بقیه خریداران به اشتراک بذار.",
                  "Tried this piece? Share your thoughts with the studio community.",
                  "Bu parçayı denediysen düşüncelerini paylaş."
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
