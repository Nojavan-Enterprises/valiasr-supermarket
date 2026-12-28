"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  closeMyTicketApi,
  createTicketApi,
  fetchMyTicketApi,
  fetchMyTicketsApi,
  replyMyTicketApi,
  type MyTicketsPage,
} from "@/lib/api";
import { fmtDate, fmtNum, fmtTime, pickText } from "@/lib/i18n";
import type { TicketCategory, TicketDTO, TicketPriority, TicketStatus } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { CustomSelect } from "@/components/CustomSelect";
import { Icon } from "@/components/Icon";
import { Pagination } from "@/components/Pagination";

type TabFilter = "all" | "open" | "answered" | "closed";

export default function CustomerTicketsPage() {
  const { lang, user, orders, openSheet, closeSheet, toast } = useTiffany();

  const [tab, setTab] = useState<TabFilter>("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MyTicketsPage | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTicket, setActiveTicket] = useState<TicketDTO | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const msgsRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetchMyTicketsApi(page, 8, tab);
      setData(res);
    } catch {}
  }, [user, page, tab]);

  const loadDetail = useCallback(async (tid: number) => {
    try {
      const detail = await fetchMyTicketApi(tid);
      setActiveTicket(detail);
    } catch {}
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  useEffect(() => {
    const el = msgsRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activeTicket?.messages?.length]);

  const catLabel = (c: TicketCategory) => {
    const map: Record<TicketCategory, string> = {
      order: pickText(lang, "سفارش و ارسال", "Order & delivery", "Sipariş"),
      sizing: pickText(lang, "کیفیت و تازگی کالا", "Product quality", "Ürün kalitesi"),
      payment: pickText(lang, "پرداخت و تراکنش", "Payment", "Ödeme"),
      return: pickText(lang, "تعویض و مرجوعی", "Exchange & return", "Değişim"),
      other: pickText(lang, "سایر موارد", "Other", "Diğer"),
    };
    return map[c] || c;
  };

  const statusLabel = (s: TicketStatus) => {
    const map: Record<TicketStatus, string> = {
      open: pickText(lang, "باز", "Open", "Açık"),
      pending: pickText(lang, "در حال بررسی", "In review", "İnceleniyor"),
      answered: pickText(lang, "پاسخ داده‌شده", "Answered", "Yanıtlandı"),
      closed: pickText(lang, "بسته", "Closed", "Kapalı"),
    };
    return map[s] || s;
  };

  const openNewTicketSheet = () => {
    const NewTicketForm = () => {
      const [subject, setSubject] = useState("");
      const [category, setCategory] = useState<TicketCategory>("order");
      const [orderCode, setOrderCode] = useState(orders[0]?.code || "");
      const [priority, setPriority] = useState<TicketPriority>("normal");
      const [message, setMessage] = useState("");
      const [submitting, setSubmitting] = useState(false);

      return (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!subject.trim() || !message.trim() || submitting) return;
            setSubmitting(true);
            try {
              const created = await createTicketApi({
                subject: subject.trim(),
                category,
                order_code: orderCode.trim(),
                priority,
                message: message.trim(),
              });
              closeSheet();
              toast(pickText(lang, `تیکت ${created.code} ثبت شد`, `Ticket ${created.code} created`, `Talep ${created.code} açıldı`));
              setTab("all");
              setPage(1);
              setSelectedId(created.id);
              setActiveTicket(created);
              loadList();
            } catch (err) {
              toast(err instanceof Error ? err.message : "Failed to create ticket");
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <h2>{pickText(lang, "ثبت تیکت جدید", "New Support Ticket", "Yeni Destek Talebi")}</h2>
          <p className="lede">
            {pickText(
              lang,
              "تیم پشتیبانی سوپرمارکت ولیعصر در کوتاه‌ترین زمان به تیکت تو پاسخ می‌ده.",
              "Our studio support team will reply directly to your ticket.",
              "Stüdyo destek ekibimiz en kısa sürede yanıtlayacaktır."
            )}
          </p>

          <div className="field" style={{ marginTop: 16 }}>
            <label>{pickText(lang, "موضوع تیکت", "Subject", "Konu")}</label>
            <input
              value={subject}
              required
              minLength={3}
              maxLength={180}
              placeholder={pickText(lang, "مثلاً: پیگیری زمان تحویل سفارش", "e.g. Size exchange request", "Örn: Beden değişimi")}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label>{pickText(lang, "دسته‌بندی", "Category", "Kategori")}</label>
              <CustomSelect
                value={category}
                onChange={(v) => setCategory(v as TicketCategory)}
                options={[
                  { value: "order", label: catLabel("order") },
                  { value: "sizing", label: catLabel("sizing") },
                  { value: "payment", label: catLabel("payment") },
                  { value: "return", label: catLabel("return") },
                  { value: "other", label: catLabel("other") },
                ]}
              />
            </div>
            <div className="field">
              <label>{pickText(lang, "اولویت", "Priority", "Öncelik")}</label>
              <CustomSelect
                value={priority}
                onChange={(v) => setPriority(v as TicketPriority)}
                options={[
                  { value: "low", label: pickText(lang, "کم", "Low", "Düşük") },
                  { value: "normal", label: pickText(lang, "عادی", "Normal", "Normal") },
                  { value: "high", label: pickText(lang, "فوری", "High", "Acil") },
                ]}
              />
            </div>
          </div>

          <div className="field">
            <label>{pickText(lang, "کد سفارش مرتبط (اختیاری)", "Related order code (optional)", "İlgili sipariş kodu")}</label>
            {orders.length > 0 ? (
              <CustomSelect
                value={orderCode}
                onChange={setOrderCode}
                options={[
                  { value: "", label: pickText(lang, "بدون سفارش خاص", "None", "Yok") },
                  ...orders.map((o) => ({ value: o.code, label: o.code })),
                ]}
              />
            ) : (
              <input dir="ltr" value={orderCode} placeholder="VL-12345" onChange={(e) => setOrderCode(e.target.value)} />
            )}
          </div>

          <div className="field">
            <label>{pickText(lang, "توضیحات", "Message", "Mesaj")}</label>
            <textarea
              rows={4}
              required
              minLength={2}
              value={message}
              placeholder={pickText(lang, "جزئیات درخواستت رو بنویس…", "Describe how we can help…", "Detayları yaz…")}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
            <button type="button" className="btn btn-line" onClick={closeSheet}>
              {pickText(lang, "انصراف", "Cancel", "İptal")}
            </button>
            <button type="submit" className="btn btn-ink" disabled={submitting}>
              {submitting ? "…" : pickText(lang, "ارسال تیکت", "Submit ticket", "Gönder")}
            </button>
          </div>
        </form>
      );
    };

    openSheet({ label: "New ticket", content: <NewTicketForm /> });
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim() || sending) return;
    setSending(true);
    try {
      await replyMyTicketApi(activeTicket.id, replyText.trim());
      setReplyText("");
      await loadDetail(activeTicket.id);
      await loadList();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not send reply");
    } finally {
      setSending(false);
    }
  };

  const handleCloseTicket = async () => {
    if (!activeTicket) return;
    try {
      await closeMyTicketApi(activeTicket.id);
      toast(pickText(lang, "تیکت بسته شد", "Ticket closed", "Talep kapatıldı"));
      await loadDetail(activeTicket.id);
      await loadList();
    } catch {}
  };

  if (!user) {
    return (
      <div className="auth-wrap">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div className="ord-empty-ico" style={{ margin: "0 auto 14px" }}>
            <Icon name="ticket" size={26} />
          </div>
          <p className="eyebrow">{pickText(lang, "مرکز پشتیبانی", "Support Center", "Destek Merkezi")}</p>
          <h1 className="serif" style={{ fontSize: 28, marginTop: 6 }}>
            {pickText(lang, "تیکت‌های پشتیبانی", "Support Tickets", "Destek Talepleri")}
          </h1>
          <p className="lede" style={{ marginBottom: 22 }}>
            {pickText(
              lang,
              "برای ثبت و پیگیری تیکت وارد حساب کاربریت شو؛ یا از دکمه‌ی چت زنده پایین صفحه مستقیم با پشتیبانی صحبت کن.",
              "Sign in to open and track support tickets — or use the live chat button below to message us right now.",
              "Destek talebi açmak için giriş yap veya aşağıdaki canlı sohbeti kullan."
            )}
          </p>
          <Link href="/auth" className="btn btn-ink btn-block">
            {pickText(lang, "ورود / ثبت‌نام", "Sign in / Register", "Giriş yap")}
          </Link>
        </div>
      </div>
    );
  }

  const counts = data?.counts ?? { all: 0, open: 0, answered: 0, closed: 0 };
  const list = data?.items ?? [];

  const tabs: { id: TabFilter; label: string }[] = [
    { id: "all", label: `${pickText(lang, "همه", "All", "Tümü")} (${fmtNum(lang, counts.all)})` },
    { id: "open", label: `${pickText(lang, "باز", "Open", "Açık")} (${fmtNum(lang, counts.open)})` },
    { id: "answered", label: `${pickText(lang, "پاسخ داده‌شده", "Answered", "Yanıtlandı")} (${fmtNum(lang, counts.answered)})` },
    { id: "closed", label: `${pickText(lang, "بسته", "Closed", "Kapalı")} (${fmtNum(lang, counts.closed)})` },
  ];

  return (
    <div className="page-wide wrap">
      <div className="topgap" />

      <header className="ord-page-head">
        <div>
          <p className="eyebrow">{pickText(lang, "مرکز پشتیبانی", "Support Desk", "Destek Merkezi")}</p>
          <h1 className="serif" style={{ fontSize: "clamp(28px, 5vw, 38px)", marginTop: 4 }}>
            {pickText(lang, "تیکت‌های پشتیبانی", "Support Tickets", "Destek Talepleri")}
          </h1>
        </div>
        <button type="button" className="btn btn-ink btn-s" onClick={openNewTicketSheet}>
          <Icon name="plus" size={16} />
          <span>{pickText(lang, "تیکت جدید", "New ticket", "Yeni talep")}</span>
        </button>
      </header>

      <div style={{ marginBottom: 20 }}>
        <div className="tadm-seg">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? "on" : undefined}
              onClick={() => { setTab(t.id); setPage(1); }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="tk-layout">
        {/* Ticket List */}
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
                      <span className={`tk-pill tk-pill--${t.status}`}>{statusLabel(t.status)}</span>
                    </div>
                    <b className="tk-subj">{t.subject}</b>
                    <div className="tk-item-meta">
                      <span>{catLabel(t.category)}</span>
                      {t.order_code && <span dir="ltr">· {t.order_code}</span>}
                      <span>· {fmtDate(lang, t.updated_at)}</span>
                    </div>
                  </button>
                ))}
              </div>
              {data && <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} scrollTop={false} />}
            </>
          ) : (
            <div className="ord-empty">
              <div className="ord-empty-ico">
                <Icon name="ticket" size={26} />
              </div>
              <h3>{pickText(lang, "هنوز تیکتی نداری", "No tickets yet", "Henüz talep yok")}</h3>
              <p className="lede" style={{ maxWidth: 340 }}>
                {pickText(
                  lang,
                  "هر سؤالی درباره سفارش، کیفیت کالا یا پرداخت داری تیکت بزن یا از چت آنلاین استفاده کن.",
                  "Need help with an order, exchange or sizing? Open a ticket or start a live chat.",
                  "Siparişin veya bedeninle ilgili destek talebi oluşturabilirsin."
                )}
              </p>
              <div style={{ height: 16 }} />
              <button type="button" className="btn btn-ink btn-s" onClick={openNewTicketSheet}>
                <Icon name="plus" size={15} />
                <span>{pickText(lang, "ثبت اولین تیکت", "Open first ticket", "Talep aç")}</span>
              </button>
            </div>
          )}
        </section>

        {/* Ticket Thread Pane */}
        <section className="tk-thread-col">
          {activeTicket ? (
            <div className="tk-thread-card form-slide">
              <header className="tk-thread-head">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="tk-code" dir="ltr">{activeTicket.code}</span>
                    <span className={`tk-pill tk-pill--${activeTicket.status}`}>{statusLabel(activeTicket.status)}</span>
                    <span className="tadm-pill">{catLabel(activeTicket.category)}</span>
                    {activeTicket.order_code && <span className="tadm-pill" dir="ltr">{activeTicket.order_code}</span>}
                  </div>
                  <h2 style={{ fontSize: 18, marginTop: 8 }}>{activeTicket.subject}</h2>
                </div>
                {activeTicket.status !== "closed" && (
                  <button type="button" className="btn btn-line btn-s" onClick={handleCloseTicket}>
                    {pickText(lang, "بستن تیکت", "Close", "Kapat")}
                  </button>
                )}
              </header>

              <div ref={msgsRef} className="tk-msgs">
                {(activeTicket.messages || []).map((m) => {
                  const mine = m.sender_role === "customer";
                  return (
                    <div key={m.id} className={`cchat-msg${mine ? " is-me" : " is-adm"}`}>
                      <div className="cchat-bubble">
                        <small className="cchat-sender">
                          {mine ? pickText(lang, "شما", "You", "Sen") : m.sender_name || pickText(lang, "پشتیبانی سوپرمارکت ولیعصر", "Valiasr Support", "Destek")}
                        </small>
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
                  value={replyText}
                  placeholder={pickText(lang, "پاسخ خود را بنویسید…", "Write a reply…", "Yanıt yaz…")}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <button type="submit" className="btn btn-ink btn-s" disabled={sending || !replyText.trim()}>
                  <Icon name="send" size={15} />
                  <span>{sending ? "…" : pickText(lang, "ارسال پاسخ", "Send", "Gönder")}</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="tk-placeholder">
              <Icon name="message" size={28} />
              <p className="tiny">
                {pickText(lang, "یک تیکت از لیست انتخاب کن تا مکالمه‌اش رو ببینی.", "Select a ticket to view the conversation.", "Görüntülemek için bir talep seç.")}
              </p>
            </div>
          )}
        </section>
      </div>

      <div style={{ height: 48 }} />
    </div>
  );
}
