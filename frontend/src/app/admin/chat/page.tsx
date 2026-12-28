"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  adminChatMessagesApi,
  adminChatSessionsApi,
  adminPatchChatSessionApi,
  adminSendChatHttpApi,
  getAccessToken,
  getWsBaseUrl,
} from "@/lib/api";
import { fmtTime, pickText } from "@/lib/i18n";
import type { ChatMessageDTO, ChatSessionDTO } from "@/lib/types";
import { useTiffany } from "@/context/TiffanyContext";
import { Icon } from "@/components/Icon";

export default function AdminLiveChatPage() {
  const { lang, toast } = useTiffany();

  const [wsConnected, setWsConnected] = useState(false);
  const [sessions, setSessions] = useState<ChatSessionDTO[]>([]);
  const [q, setQ] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [customerTyping, setCustomerTyping] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectedKeyRef = useRef<string | null>(null);
  selectedKeyRef.current = selectedKey;

  const loadSessions = useCallback(async () => {
    try {
      const res = await adminChatSessionsApi(q.trim());
      setSessions(res.items);
    } catch {}
  }, [q]);

  const openSession = useCallback(async (key: string) => {
    setSelectedKey(key);
    try {
      const res = await adminChatMessagesApi(key);
      setMessages(res.messages);
      setSessions((prev) => prev.map((s) => (s.session_key === key ? { ...s, unread_admin: 0 } : s)));
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "read", session_key: key }));
      }
    } catch {}
  }, []);

  useEffect(() => {
    const t = window.setTimeout(loadSessions, q ? 200 : 0);
    return () => window.clearTimeout(t);
  }, [loadSessions, q]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, customerTyping, selectedKey]);

  // Connect Admin WebSocket for real-time incoming messages, typing & presence
  useEffect(() => {
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const tok = getAccessToken();
      if (!tok) return;
      const url = `${getWsBaseUrl()}/api/ws/admin/chat?token=${encodeURIComponent(tok)}`;
      try {
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          retryRef.current = 0;
        };

        ws.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data);
            if (data.type === "connected" && Array.isArray(data.online_sessions)) {
              const onlineSet = new Set<string>(data.online_sessions);
              setSessions((prev) => prev.map((s) => ({ ...s, online: onlineSet.has(s.session_key) })));
            } else if (data.type === "presence") {
              setSessions((prev) =>
                prev.map((s) => (s.session_key === data.session_key ? { ...s, online: Boolean(data.online) } : s))
              );
            } else if (data.type === "typing" && data.role === "customer") {
              setCustomerTyping((prev) => ({ ...prev, [data.session_key]: Boolean(data.typing) }));
            } else if (data.type === "session_update" && data.session) {
              const updated = data.session as ChatSessionDTO;
              setSessions((prev) => {
                const exists = prev.some((s) => s.session_key === updated.session_key);
                const list = exists
                  ? prev.map((s) => (s.session_key === updated.session_key ? updated : s))
                  : [updated, ...prev];
                return [...list].sort((a, b) => b.last_message_at - a.last_message_at);
              });
            } else if (data.type === "message" && data.message && data.session) {
              const msg = data.message as ChatMessageDTO;
              const sess = data.session as ChatSessionDTO;
              const isCurrent = selectedKeyRef.current === sess.session_key;

              if (isCurrent) {
                setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
                setCustomerTyping((prev) => ({ ...prev, [sess.session_key]: false }));
                if (msg.sender_role === "customer" && ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ type: "read", session_key: sess.session_key }));
                }
              }

              setSessions((prev) => {
                const patchedSess = isCurrent ? { ...sess, unread_admin: 0 } : sess;
                const exists = prev.some((s) => s.session_key === sess.session_key);
                const list = exists
                  ? prev.map((s) => (s.session_key === sess.session_key ? patchedSess : s))
                  : [patchedSess, ...prev];
                return [...list].sort((a, b) => b.last_message_at - a.last_message_at);
              });
            }
          } catch {}
        };

        ws.onclose = () => {
          setWsConnected(false);
          wsRef.current = null;
          if (!disposed) {
            const delay = Math.min(8000, 1200 * Math.pow(1.6, retryRef.current));
            retryRef.current += 1;
            timerRef.current = window.setTimeout(connect, delay);
          }
        };

        ws.onerror = () => ws.close();
      } catch {}
    };

    connect();
    return () => {
      disposed = true;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      wsRef.current?.close();
    };
  }, []);

  const sendTyping = (typing: boolean) => {
    if (!selectedKey || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: "typing", session_key: selectedKey, typing }));
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    sendTyping(Boolean(val.trim()));
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => sendTyping(false), 1800);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!selectedKey || !text) return;
    setDraft("");
    sendTyping(false);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "message", session_key: selectedKey, body: text }));
    } else {
      try {
        const msg = await adminSendChatHttpApi(selectedKey, text);
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      } catch {
        toast("Could not send message");
      }
    }
  };

  const activeSession = sessions.find((s) => s.session_key === selectedKey) || null;

  return (
    <div className="tadm-page">
      <header className="tadm-head">
        <div>
          <p className="eyebrow">
            WebSocket Real-Time ·{" "}
            <span style={{ color: wsConnected ? "var(--c-sage)" : "var(--c-amber)" }}>
              {wsConnected ? pickText(lang, "متصل", "Connected", "Bağlı") : pickText(lang, "در حال اتصال…", "Reconnecting…", "Bağlanıyor…")}
            </span>
          </p>
          <h1>{pickText(lang, "چت زنده پشتیبانی", "Live Support Chat", "Canlı Destek")}</h1>
        </div>
        <button type="button" className="btn btn-line btn-s" onClick={loadSessions}>
          <Icon name="refresh" size={16} />
          <span>{pickText(lang, "بروزرسانی", "Refresh", "Yenile")}</span>
        </button>
      </header>

      <div className="achat-desk">
        {/* Sessions Sidebar */}
        <aside className="achat-side">
          <label className="tadm-search" style={{ width: "100%" }}>
            <Icon name="search" size={16} />
            <input
              type="search"
              value={q}
              placeholder={pickText(lang, "جستجو در گفت‌وگوها…", "Search chats…", "Ara…")}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>

          <div className="achat-sessions">
            {sessions.length ? (
              sessions.map((s) => (
                <button
                  key={s.session_key}
                  type="button"
                  className={`achat-sess${selectedKey === s.session_key ? " on" : ""}`}
                  onClick={() => openSession(s.session_key)}
                >
                  <div className="achat-sess-av">
                    <span>{(s.visitor_name || "G").trim().charAt(0).toUpperCase()}</span>
                    <i className={`cchat-dot${s.online ? " is-on" : ""}`} />
                  </div>
                  <div className="achat-sess-body">
                    <div className="achat-sess-top">
                      <b>{s.visitor_name || s.session_key}</b>
                      <small dir="ltr">{fmtTime(lang, s.last_message_at)}</small>
                    </div>
                    <div className="achat-sess-bot">
                      <span className="tiny">
                        {customerTyping[s.session_key]
                          ? pickText(lang, "در حال نوشتن…", "Typing…", "Yazıyor…")
                          : s.last_message || "—"}
                      </span>
                      {s.unread_admin > 0 && <span className="achat-unread">{s.unread_admin}</span>}
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className="tadm-empty tadm-empty--compact">
                <p className="tiny">
                  {pickText(lang, "هنوز گفت‌وگویی شروع نشده.", "No live chats yet.", "Henüz sohbet yok.")}
                </p>
              </div>
            )}
          </div>
        </aside>

        {/* Conversation Pane */}
        <section className="achat-main">
          {activeSession ? (
            <>
              <header className="achat-head">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div className="achat-sess-av">
                    <span>{(activeSession.visitor_name || "G").trim().charAt(0).toUpperCase()}</span>
                    <i className={`cchat-dot${activeSession.online ? " is-on" : ""}`} />
                  </div>
                  <div>
                    <b>{activeSession.visitor_name}</b>
                    <p className="tiny">
                      {activeSession.visitor_phone ? <span dir="ltr">{activeSession.visitor_phone} · </span> : null}
                      {activeSession.online
                        ? pickText(lang, "آنلاین", "Online now", "Çevrimiçi")
                        : pickText(lang, "آفلاین", "Offline", "Çevrimdışı")}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-line btn-s"
                  onClick={async () => {
                    const next = activeSession.status === "open" ? "closed" : "open";
                    await adminPatchChatSessionApi(activeSession.session_key, { status: next });
                    toast(next === "closed" ? "Chat closed" : "Chat reopened");
                  }}
                >
                  {activeSession.status === "open"
                    ? pickText(lang, "بستن گفت‌وگو", "Close chat", "Kapat")
                    : pickText(lang, "بازگشایی", "Reopen", "Yeniden aç")}
                </button>
              </header>

              <div ref={scrollRef} className="achat-msgs">
                {messages.map((m) => {
                  const isAdm = m.sender_role === "admin";
                  return (
                    <div key={m.id} className={`cchat-msg${isAdm ? " is-me" : " is-adm"}`}>
                      <div className="cchat-bubble">
                        <small className="cchat-sender">{m.sender_name}</small>
                        <p>{m.body}</p>
                        <span className="cchat-time" dir="ltr">{fmtTime(lang, m.created_at)}</span>
                      </div>
                    </div>
                  );
                })}
                {customerTyping[activeSession.session_key] && (
                  <div className="cchat-msg is-adm">
                    <div className="cchat-bubble cchat-typing">
                      <span /><span /><span />
                    </div>
                  </div>
                )}
              </div>

              <form className="achat-form" onSubmit={handleSend}>
                <input
                  value={draft}
                  placeholder={pickText(lang, "پاسخ لحظه‌ای به مشتری…", "Reply live…", "Yanıt yaz…")}
                  onChange={(e) => handleDraftChange(e.target.value)}
                />
                <button type="submit" className="btn btn-ink btn-s" disabled={!draft.trim()}>
                  <Icon name="send" size={15} />
                  <span>{pickText(lang, "ارسال", "Send", "Gönder")}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="tk-placeholder" style={{ height: "100%" }}>
              <Icon name="headset" size={30} />
              <p className="tiny">
                {pickText(lang, "یک گفت‌وگو را از لیست انتخاب کنید تا چت زنده باز شود.", "Select a conversation to start chatting live.", "Bir sohbet seçin.")}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
