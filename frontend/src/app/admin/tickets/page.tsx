"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminGetTicketApi,
  adminPatchTicketApi,
  adminReplyTicketApi,
  adminTicketsApi,
  type AdminTicketsPage,
} from "@/lib/api";
import { fmtDate, fmtNum, fmtTime, pickText } from "@/lib/i18n";
import type { TicketDTO, TicketPriority, TicketStatus } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { CustomSelect } from "@/components/CustomSelect";
import { Icon } from "@/components/Icon";
import { Pagination } from "@/components/Pagination";

type Filter = "all" | "open" | "pending" | "answered" | "closed";

export default function AdminTicketsPage() {
  const { lang, toast } = useTiffany();

  const [data, setData] = useState<AdminTicketsPage | null>(null);
  const [status, setStatus] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [active, setActive] = useState<TicketDTO | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const msgsRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async () => {
    try {
      setData(await adminTicketsApi(page, 12, status, q.trim()));
    } catch {}
  }, [page, status, q]);

  const loadDetail = useCallback(async (tid: number) => {
    try {
      setActive(await adminGetTicketApi(tid));
    } catch {}
  }, []);

  useEffect(() => {
    const t = window.setTimeout(loadList, q ? 220 : 0);
    return () => window.clearTimeout(t);
  }, [loadList, q]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  useEffect(() => {
    const el = msgsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active?.messages?.length]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !reply.trim() || sending) return;
    setSending(true);
    try {
      await adminReplyTicketApi(active.id, reply.trim());
      setReply("");
      toast(pickText(lang, "پاسخ ارسال شد", "Reply sent", "Yanıt gönderildi"));
      await loadDetail(active.id);
      await loadList();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed");
    } finally {
      setSending(false);
    }
  };

  const updateMeta = async (patch: { status?: TicketStatus; priority?: TicketPriority }) => {
    if (!active) return;
    try {
      await adminPatchTicketApi(active.id, patch);
      toast(pickText(lang, "تیکت بروزرسانی شد", "Ticket updated", "Güncellendi"));
      await loadDetail(active.id);
      await loadList();
    } catch {}
  };

  const counts = data?.counts ?? { all: 0, open: 0, pending: 0, answered: 0, closed: 0 };
  const list = data?.items ?? [];

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: pickText(lang, "همه", "All", "Tümü") },
    { id: "open", label: pickText(lang, "باز", "Open", "Açık") },
    { id: "pending", label: pickText(lang, "در بررسی", "Pending", "Bekleyen") },
    { id: "answered", label: pickText(lang, "پاسخ داده‌شده", "Answered", "Yanıtlandı") },
    { id: "closed", label: pickText(lang, "بسته", "Closed", "Kapalı") },
  ];

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">{pickText(lang, "پشتیبانی مشتریان", "Customer Support", "Destek")}</p>
          <h1>{pickText(lang, "تیکت‌های پشتیبانی", "Support Tickets", "Destek Talepleri")}</h1>
        </div>
        <button type="button" className="btn btn-line btn-s" onClick={loadList}>
          <Icon name="refresh" size={16} />
          <span>{pickText(lang, "بروزرسانی", "Refresh", "Yenile")}</span>
        </button>
      </header>

      <section className="tadm-kpis">
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "باز", "Open", "Açık")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.open)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "در حال بررسی", "Pending", "Bekleyen")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.pending)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "پاسخ داده‌شده", "Answered", "Yanıtlandı")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.answered)}</strong>
        </div>
        <div className="tadm-kpi">
          <span className="eyebrow">{pickText(lang, "بسته", "Closed", "Kapalı")}</span>
          <strong className="tadm-kpi-num">{fmtNum(lang, counts.closed)}</strong>
        </div>
      </section>

      <div className="tadm-toolbar">
        <div className="tadm-seg">
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              className={status === f.id ? "on" : undefined}
              onClick={() => { setStatus(f.id); setPage(1); }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="tadm-search">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={q}
            placeholder={pickText(lang, "کد تیکت، موضوع، مشتری…", "Code, subject, customer…", "Ara…")}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
          />
        </label>
      </div>

      <div className="tk-layout">
        <section className="tk-list-col">
          {list.length ? (
            <>
              <div className="tk-list">
                {list.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`tk-item${selectedId === t.id ? " on" : ""}`}
                    onClick={() => setSelectedId(t.id)}
                  >
                    <div className="tk-item-top">
                      <span className="tk-code" dir="ltr">{t.code}</span>
                      <div style={{ display: "flex", gap: 6 }}>
                        {t.priority === "high" && <span className="pay-pill pay-pill--failed">High</span>}
                        <span className={`tk-pill tk-pill--${t.status}`}>{t.status}</span>
                      </div>
                    </div>
                    <b className="tk-subj">{t.subject}</b>
                    <div className="tk-item-meta">
                      <span>{t.customer_name}</span>
                      <span dir="ltr">· {t.customer_phone}</span>
                      {t.order_code && <span dir="ltr">· {t.order_code}</span>}
                    </div>
                  </button>
                ))}
              </div>
              {data && <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} scrollTop={false} />}
            </>
          ) : (
            <div className="tadm-empty">
              <Icon name="ticket" size={26} />
              <p className="tiny">{pickText(lang, "تیکتی در این فیلتر نیست.", "No tickets found.", "Talep yok.")}</p>
            </div>
          )}
        </section>

        <section className="tk-thread-col">
          {active ? (
            <div className="tk-thread-card form-slide">
              <header className="tk-thread-head">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="tk-code" dir="ltr">{active.code}</span>
                    <span className="tadm-pill">{active.category}</span>
                    {active.order_code && <span className="tadm-pill" dir="ltr">{active.order_code}</span>}
                  </div>
                  <h2 style={{ fontSize: 18, marginTop: 8 }}>{active.subject}</h2>
                  <p className="tiny" style={{ marginTop: 4 }}>
                    {active.customer_name} · <span dir="ltr">{active.customer_phone}</span>
                  </p>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <CustomSelect
                    compact
                    value={active.status}
                    onChange={(v) => updateMeta({ status: v as TicketStatus })}
                    options={[
                      { value: "open", label: pickText(lang, "باز", "Open", "Açık") },
                      { value: "pending", label: pickText(lang, "در بررسی", "Pending", "Bekleyen") },
                      { value: "answered", label: pickText(lang, "پاسخ داده‌شده", "Answered", "Yanıtlandı") },
                      { value: "closed", label: pickText(lang, "بسته", "Closed", "Kapalı") },
                    ]}
                  />
                  <CustomSelect
                    compact
                    value={active.priority}
                    onChange={(v) => updateMeta({ priority: v as TicketPriority })}
                    options={[
                      { value: "low", label: pickText(lang, "اولویت کم", "Low", "Düşük") },
                      { value: "normal", label: pickText(lang, "اولویت عادی", "Normal", "Normal") },
                      { value: "high", label: pickText(lang, "فوری", "High", "Acil") },
                    ]}
                  />
                </div>
              </header>

              <div ref={msgsRef} className="tk-msgs">
                {(active.messages || []).map((m) => {
                  const isAdm = m.sender_role === "admin";
                  return (
                    <div key={m.id} className={`cchat-msg${isAdm ? " is-me" : " is-adm"}`}>
                      <div className="cchat-bubble">
                        <small className="cchat-sender">{m.sender_name || m.sender_role}</small>
                        <p>{m.body}</p>
                        <span className="cchat-time" dir="ltr">
                          {fmtDate(lang, m.created_at)} · {fmtTime(lang, m.created_at)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form className="tk-reply-form" onSubmit={handleReply}>
                <textarea
                  rows={2}
                  value={reply}
                  placeholder={pickText(lang, "پاسخ پشتیبانی سوپرمارکت ولیعصر…", "Write support reply…", "Yanıt yaz…")}
                  onChange={(e) => setReply(e.target.value)}
                />
                <button type="submit" className="btn btn-val-primary btn-s" disabled={sending || !reply.trim()}>
                  <Icon name="send" size={15} />
                  <span>{sending ? "…" : pickText(lang, "ارسال پاسخ", "Reply", "Yanıtla")}</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="tk-placeholder">
              <Icon name="ticket" size={28} />
              <p className="tiny">
                {pickText(lang, "یک تیکت انتخاب کن تا جزئیات و مکالمه‌اش باز بشه.", "Select a ticket to reply.", "Yanıtlamak için bir talep seç.")}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
