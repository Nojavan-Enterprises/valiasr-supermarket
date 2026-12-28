"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchCustomerChatApi, getAccessToken, getWsBaseUrl } from "@/lib/api";
import { fmtTime, pickText } from "@/lib/i18n";
import type { ChatMessageDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "./Icon";

const GUEST_CHAT_KEY = "tiffany.chat.guest_id";

function getOrCreateGuestKey(): string {
  if (typeof window === "undefined") return "g-ssr";
  try {
    let id = localStorage.getItem(GUEST_CHAT_KEY);
    if (!id) {
      id = "g-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      localStorage.setItem(GUEST_CHAT_KEY, id);
    }
    return id;
  } catch {
    return "g-temp";
  }
}

export function ChatWidget() {
  const { lang, hydrated, user, settings } = useTiffany();

  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [unread, setUnread] = useState(0);
  const [adminTyping, setAdminTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [introDone, setIntroDone] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  const sessionKey = hydrated ? (user ? `u-${user.id}` : getOrCreateGuestKey()) : "";

  useEffect(() => {
    if (user) {
      setIntroDone(true);
    } else if (typeof window !== "undefined") {
      try {
        const savedName = localStorage.getItem("tiffany.chat.name") || "";
        const savedPhone = localStorage.getItem("tiffany.chat.phone") || "";
        if (savedName) {
          setGuestName(savedName);
          setGuestPhone(savedPhone);
          setIntroDone(true);
        }
      } catch {}
    }
  }, [user]);

  // Auto-scroll messages
  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, adminTyping, open]);

  // Load initial history & unread badge
  useEffect(() => {
    if (!sessionKey) return;
    fetchCustomerChatApi(sessionKey)
      .then((res) => {
        if (Array.isArray(res.messages)) setMessages(res.messages);
        if (res.session && !openRef.current) {
          setUnread(res.session.unread_user || 0);
        }
        if (res.messages?.length) setIntroDone(true);
      })
      .catch(() => {});
  }, [sessionKey]);

  const connect = useCallback(() => {
    if (!sessionKey || typeof window === "undefined") return;
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const qs = new URLSearchParams();
    const tok = getAccessToken();
    if (tok) qs.set("token", tok);
    if (guestName.trim()) qs.set("name", guestName.trim());
    if (guestPhone.trim()) qs.set("phone", guestPhone.trim());

    const wsUrl = `${getWsBaseUrl()}/api/ws/chat/${encodeURIComponent(sessionKey)}?${qs.toString()}`;
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        retryRef.current = 0;
      };

      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.type === "init" && Array.isArray(data.messages)) {
            setMessages(data.messages);
          } else if (data.type === "message" && data.message) {
            const incoming = data.message as ChatMessageDTO;
            setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
            if (incoming.sender_role === "admin") {
              setAdminTyping(false);
              if (!openRef.current) setUnread((n) => n + 1);
            }
          } else if (data.type === "typing" && data.role === "admin") {
            setAdminTyping(Boolean(data.typing));
          }
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        if (openRef.current) {
          const delay = Math.min(8000, 1200 * Math.pow(1.6, retryRef.current));
          retryRef.current += 1;
          timerRef.current = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {}
  }, [sessionKey, guestName, guestPhone]);

  // Connect WS when widget opens (or keep live once opened)
  useEffect(() => {
    if (!sessionKey) return;
    if (open) {
      setUnread(0);
      connect();
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [open, sessionKey, connect]);

  // Cleanup socket on unmount or sessionKey change
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [sessionKey]);

  const sendTyping = (typing: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "typing", typing }));
    }
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    sendTyping(Boolean(val.trim()));
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => sendTyping(false), 1800);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: "message",
          body: text,
          name: user?.name || guestName.trim(),
          phone: user?.phone || guestPhone.trim(),
        })
      );
      sendTyping(false);
      setDraft("");
    } else {
      connect();
    }
  };

  const handleGuestStart = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (guestName.trim()) localStorage.setItem("tiffany.chat.name", guestName.trim());
      if (guestPhone.trim()) localStorage.setItem("tiffany.chat.phone", guestPhone.trim());
    } catch {}
    setIntroDone(true);
    connect();
  };

  if (!hydrated) return null;

  return (
    <div className="cchat-root">
      <div
        className={`cchat-panel${open ? " open" : ""}`}
        role="dialog"
        aria-label={pickText(lang, "چت زنده با پشتیبانی", "Live support chat", "Canlı destek")}
        aria-hidden={!open}
      >
        <header className="cchat-head">
          <div className="cchat-head-info">
            <span className="cchat-avatar">
              <Icon name="headset" size={18} />
              <i className={`cchat-dot${connected ? " is-on" : ""}`} />
            </span>
            <div>
              <b>{pickText(lang, `پشتیبانی ${settings.brand_name}`, `${settings.brand_name} Support`, `${settings.brand_name} Destek`)}</b>
              <span className="cchat-status">
                {connected
                  ? pickText(lang, "آنلاین · پاسخگویی لحظه‌ای", "Online · Real-time", "Çevrimiçi")
                  : pickText(lang, "در حال اتصال…", "Connecting…", "Bağlanıyor…")}
              </span>
            </div>
          </div>

          <div className="cchat-head-acts">
            <Link
              href="/tickets"
              className="cchat-ticket-link"
              title={pickText(lang, "ثبت تیکت پشتیبانی", "Open a support ticket", "Destek talebi")}
              onClick={() => setOpen(false)}
            >
              <Icon name="ticket" size={15} />
              <span>{pickText(lang, "تیکت", "Ticket", "Talep")}</span>
            </Link>
            <button
              type="button"
              className="cchat-close"
              aria-label={pickText(lang, "بستن چت", "Close chat", "Kapat")}
              onClick={() => setOpen(false)}
            >
              <Icon name="close" size={17} />
            </button>
          </div>
        </header>

        {!introDone ? (
          <form className="cchat-intro" onSubmit={handleGuestStart}>
            <p className="eyebrow">{pickText(lang, "گفت‌وگوی آنلاین", "Live Chat", "Canlı Sohbet")}</p>
            <h3>{pickText(lang, "چطور می‌تونیم کمکت کنیم؟", "How can we help?", "Nasıl yardımcı olabiliriz?")}</h3>
            <p className="tiny" style={{ marginBottom: 14, lineHeight: 1.7 }}>
              {pickText(
                lang,
                "نامت رو وارد کن تا مستقیم به پشتیبان سوپرمارکت ولیعصر وصل بشی.",
                "Share your name to connect directly with our studio team.",
                "Stüdyo ekibimize bağlanmak için adını yaz."
              )}
            </p>
            <div className="field">
              <label>{pickText(lang, "نام", "Name", "Ad")}</label>
              <input
                value={guestName}
                required
                placeholder={pickText(lang, "نام شما…", "Your name…", "Adınız…")}
                onChange={(e) => setGuestName(e.target.value)}
              />
            </div>
            <div className="field">
              <label>{pickText(lang, "شماره تماس (اختیاری)", "Phone (optional)", "Telefon (isteğe bağlı)")}</label>
              <input dir="ltr" inputMode="tel" value={guestPhone} placeholder="0912..." onChange={(e) => setGuestPhone(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-ink btn-block">
              {pickText(lang, "شروع گفت‌وگو", "Start chat", "Sohbete başla")}
            </button>
          </form>
        ) : (
          <>
            <div ref={scrollRef} className="cchat-body">
              <div className="cchat-welcome">
                <p>
                  {pickText(
                    lang,
                    "سلام! سؤالی درباره کالاها، موجودی یا وضعیت سفارشت داری؟ همین‌جا بنویس تا سریع جوابت رو بدیم.",
                    "Hi! Ask us anything about sizing, stock or your order — we reply live.",
                    "Merhaba! Beden, stok veya siparişinle ilgili her şeyi buradan sorabilirsin."
                  )}
                </p>
              </div>

              {messages.map((m) => {
                const mine = m.sender_role === "customer";
                return (
                  <div key={m.id} className={`cchat-msg${mine ? " is-me" : " is-adm"}`}>
                    <div className="cchat-bubble">
                      {!mine && m.sender_name && <small className="cchat-sender">{m.sender_name}</small>}
                      <p>{m.body}</p>
                      <span className="cchat-time" dir="ltr">{fmtTime(lang, m.created_at)}</span>
                    </div>
                  </div>
                );
              })}

              {adminTyping && (
                <div className="cchat-msg is-adm">
                  <div className="cchat-bubble cchat-typing">
                    <span /><span /><span />
                  </div>
                </div>
              )}
            </div>

            <form className="cchat-form" onSubmit={handleSend}>
              <input
                value={draft}
                placeholder={pickText(lang, "پیامت رو بنویس…", "Write a message…", "Mesaj yaz…")}
                onChange={(e) => handleDraftChange(e.target.value)}
              />
              <button
                type="submit"
                className="cchat-send"
                disabled={!draft.trim() || !connected}
                aria-label={pickText(lang, "ارسال", "Send", "Gönder")}
              >
                <Icon name="send" size={16} />
              </button>
            </form>
          </>
        )}
      </div>

      <button
        type="button"
        className={`cchat-fab${open ? " is-open" : ""}`}
        aria-label={pickText(lang, "چت با پشتیبانی", "Support chat", "Canlı destek")}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name={open ? "close" : "headset"} size={21} />
        {!open && unread > 0 && <span className="cchat-fab-badge">{unread}</span>}
      </button>
    </div>
  );
}
