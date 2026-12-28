import json
from collections import defaultdict
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from ..core.cache import invalidate_dashboard
from ..core.database import SessionLocal, get_db
from ..core.security import decode_token, get_current_admin
from ..models.entities import ChatMessage, ChatSession, User, now_ms
from ..schemas.dto import ChatMessageIn, ChatSessionPatch
from ..services.serializers import serialize_chat_message, serialize_chat_session

router = APIRouter(tags=["chat"])


class ChatConnectionManager:
    def __init__(self) -> None:
        self.customer_sockets: dict[str, set[WebSocket]] = defaultdict(set)
        self.admin_sockets: set[WebSocket] = set()

    def is_customer_online(self, session_key: str) -> bool:
        return len(self.customer_sockets.get(session_key, set())) > 0

    async def connect_customer(self, session_key: str, ws: WebSocket) -> None:
        await ws.accept()
        self.customer_sockets[session_key].add(ws)
        await self.broadcast_admins({"type": "presence", "session_key": session_key, "online": True})

    async def disconnect_customer(self, session_key: str, ws: WebSocket) -> None:
        conns = self.customer_sockets.get(session_key)
        if conns and ws in conns:
            conns.discard(ws)
        if conns is not None and not conns:
            self.customer_sockets.pop(session_key, None)
            await self.broadcast_admins({"type": "presence", "session_key": session_key, "online": False})

    async def connect_admin(self, ws: WebSocket) -> None:
        await ws.accept()
        self.admin_sockets.add(ws)

    def disconnect_admin(self, ws: WebSocket) -> None:
        self.admin_sockets.discard(ws)

    async def send_to_customer(self, session_key: str, payload: dict) -> None:
        dead = []
        for ws in list(self.customer_sockets.get(session_key, set())):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.customer_sockets[session_key].discard(ws)

    async def broadcast_admins(self, payload: dict) -> None:
        dead = []
        for ws in list(self.admin_sockets):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.admin_sockets.discard(ws)


manager = ChatConnectionManager()


def _resolve_user_from_token(db: Session, token: str | None) -> User | None:
    if not token:
        return None
    try:
        data = decode_token(token, "access")
        uid = int(data["sub"])
        return db.query(User).filter(User.id == uid, User.is_active == True).first()  # noqa: E712
    except Exception:
        return None


def _get_or_create_session(
    db: Session,
    session_key: str,
    user: User | None = None,
    visitor_name: str = "",
    visitor_phone: str = "",
) -> ChatSession:
    clean_key = session_key.strip()[:80]
    sess = db.query(ChatSession).filter(ChatSession.session_key == clean_key).first()
    if sess:
        changed = False
        if user and not sess.user_id:
            sess.user_id = user.id
            changed = True
        if user and user.name and not sess.visitor_name:
            sess.visitor_name = user.name
            changed = True
        if user and user.phone and not sess.visitor_phone:
            sess.visitor_phone = user.phone
            changed = True
        if visitor_name.strip() and sess.visitor_name != visitor_name.strip():
            sess.visitor_name = visitor_name.strip()[:120]
            changed = True
        if visitor_phone.strip() and sess.visitor_phone != visitor_phone.strip():
            sess.visitor_phone = visitor_phone.strip()[:32]
            changed = True
        if changed:
            db.commit()
            db.refresh(sess)
        return sess

    now = now_ms()
    sess = ChatSession(
        session_key=clean_key,
        user_id=user.id if user else None,
        visitor_name=(visitor_name.strip() or (user.name if user else "") or "مهمان")[:120],
        visitor_phone=(visitor_phone.strip() or (user.phone if user else ""))[:32],
        status="open",
        unread_admin=0,
        unread_user=0,
        last_message="",
        last_message_at=now,
        created_at=now,
    )
    db.add(sess)
    db.commit()
    db.refresh(sess)
    return sess


# ---------------- REST HISTORY ENDPOINTS ----------------
@router.get("/api/chat/session/{session_key}")
def get_customer_chat_history(session_key: str, db: Session = Depends(get_db)):
    sess = db.query(ChatSession).filter(ChatSession.session_key == session_key.strip()).first()
    if not sess:
        return {"session": None, "messages": []}
    if sess.unread_user:
        sess.unread_user = 0
        db.commit()
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == sess.id)
        .order_by(ChatMessage.created_at.asc())
        .limit(200)
        .all()
    )
    return {
        "session": serialize_chat_session(sess, online=manager.is_customer_online(sess.session_key)),
        "messages": [serialize_chat_message(m, sess.session_key) for m in msgs],
    }


@router.get("/api/admin/chat/sessions")
def admin_list_chat_sessions(
    q: str = Query(""),
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(ChatSession).order_by(ChatSession.last_message_at.desc()).limit(100).all()
    term = q.strip().lower()
    out = []
    total_unread = 0
    for s in rows:
        total_unread += int(s.unread_admin or 0)
        if term and term not in f"{s.visitor_name} {s.visitor_phone} {s.last_message} {s.session_key}".lower():
            continue
        out.append(serialize_chat_session(s, online=manager.is_customer_online(s.session_key)))
    return {"items": out, "total_unread": total_unread}


@router.get("/api/admin/chat/sessions/{session_key}/messages")
def admin_get_chat_messages(
    session_key: str,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sess = db.query(ChatSession).filter(ChatSession.session_key == session_key.strip()).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Chat session not found")
    if sess.unread_admin:
        sess.unread_admin = 0
        db.commit()
        db.refresh(sess)
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == sess.id)
        .order_by(ChatMessage.created_at.asc())
        .limit(300)
        .all()
    )
    return {
        "session": serialize_chat_session(sess, online=manager.is_customer_online(sess.session_key)),
        "messages": [serialize_chat_message(m, sess.session_key) for m in msgs],
    }


@router.post("/api/admin/chat/sessions/{session_key}/messages")
async def admin_send_chat_message_http(
    session_key: str,
    payload: ChatMessageIn,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sess = db.query(ChatSession).filter(ChatSession.session_key == session_key.strip()).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Chat session not found")
    now = now_ms()
    msg = ChatMessage(
        session_id=sess.id,
        sender_role="admin",
        sender_name=admin.name.strip() or "پشتیبانی سوپرمارکت ولیعصر",
        body=payload.body.strip(),
        created_at=now,
    )
    db.add(msg)
    sess.status = "open"
    sess.last_message = msg.body[:240]
    sess.last_message_at = now
    sess.unread_admin = 0
    if not manager.is_customer_online(sess.session_key):
        sess.unread_user = (sess.unread_user or 0) + 1
    db.commit()
    db.refresh(msg)
    db.refresh(sess)

    msg_dto = serialize_chat_message(msg, sess.session_key)
    sess_dto = serialize_chat_session(sess, online=manager.is_customer_online(sess.session_key))
    event = {"type": "message", "session_key": sess.session_key, "message": msg_dto, "session": sess_dto}
    await manager.send_to_customer(sess.session_key, event)
    invalidate_dashboard()
    await manager.broadcast_admins(event)
    return msg_dto


@router.patch("/api/admin/chat/sessions/{session_key}")
async def admin_patch_chat_session(
    session_key: str,
    payload: ChatSessionPatch,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    sess = db.query(ChatSession).filter(ChatSession.session_key == session_key.strip()).first()
    if not sess:
        raise HTTPException(status_code=404, detail="Chat session not found")
    if payload.status is not None:
        sess.status = payload.status
    if payload.visitor_name is not None:
        sess.visitor_name = payload.visitor_name.strip()[:120]
    if payload.visitor_phone is not None:
        sess.visitor_phone = payload.visitor_phone.strip()[:32]
    db.commit()
    db.refresh(sess)
    sess_dto = serialize_chat_session(sess, online=manager.is_customer_online(sess.session_key))
    invalidate_dashboard()
    await manager.broadcast_admins({"type": "session_update", "session": sess_dto})
    await manager.send_to_customer(sess.session_key, {"type": "session_update", "session": sess_dto})
    return sess_dto


# ---------------- WEBSOCKET ENDPOINTS ----------------
@router.websocket("/api/ws/chat/{session_key}")
async def customer_chat_ws(
    ws: WebSocket,
    session_key: str,
    token: str | None = Query(None),
    name: str = Query(""),
    phone: str = Query(""),
):
    clean_key = session_key.strip()[:80]
    if not clean_key:
        await ws.close(code=4000)
        return

    await manager.connect_customer(clean_key, ws)

    db = SessionLocal()
    try:
        user = _resolve_user_from_token(db, token)
        sess = db.query(ChatSession).filter(ChatSession.session_key == clean_key).first()
        if sess:
            msgs = (
                db.query(ChatMessage)
                .filter(ChatMessage.session_id == sess.id)
                .order_by(ChatMessage.created_at.asc())
                .limit(200)
                .all()
            )
            sess.unread_user = 0
            db.commit()
            await ws.send_json({
                "type": "init",
                "session": serialize_chat_session(sess, online=True),
                "messages": [serialize_chat_message(m, clean_key) for m in msgs],
            })
        else:
            await ws.send_json({"type": "init", "session": None, "messages": []})
    finally:
        db.close()

    try:
        while True:
            raw = await ws.receive_text()
            try:
                data = json.loads(raw)
            except Exception:
                continue

            ev_type = data.get("type")
            if ev_type == "ping":
                await ws.send_json({"type": "pong"})
                continue

            if ev_type == "typing":
                await manager.broadcast_admins({
                    "type": "typing",
                    "session_key": clean_key,
                    "role": "customer",
                    "typing": bool(data.get("typing")),
                })
                continue

            if ev_type == "message":
                body = str(data.get("body") or "").strip()
                if not body:
                    continue
                v_name = str(data.get("name") or name or "").strip()
                v_phone = str(data.get("phone") or phone or "").strip()
                db = SessionLocal()
                try:
                    user = _resolve_user_from_token(db, token)
                    sess = _get_or_create_session(db, clean_key, user=user, visitor_name=v_name, visitor_phone=v_phone)
                    now = now_ms()
                    sender_name = (user.name if user and user.name else v_name or sess.visitor_name or "مهمان")[:120]
                    msg = ChatMessage(
                        session_id=sess.id,
                        sender_role="customer",
                        sender_name=sender_name,
                        body=body[:2000],
                        created_at=now,
                    )
                    db.add(msg)
                    sess.status = "open"
                    sess.last_message = msg.body[:240]
                    sess.last_message_at = now
                    sess.unread_admin = (sess.unread_admin or 0) + 1
                    sess.unread_user = 0
                    db.commit()
                    db.refresh(msg)
                    db.refresh(sess)

                    msg_dto = serialize_chat_message(msg, clean_key)
                    sess_dto = serialize_chat_session(sess, online=True)
                    event = {"type": "message", "session_key": clean_key, "message": msg_dto, "session": sess_dto}
                finally:
                    db.close()

                await manager.send_to_customer(clean_key, event)
                invalidate_dashboard()
                await manager.broadcast_admins(event)
    except WebSocketDisconnect:
        await manager.disconnect_customer(clean_key, ws)
    except Exception:
        await manager.disconnect_customer(clean_key, ws)


@router.websocket("/api/ws/admin/chat")
async def admin_chat_ws(ws: WebSocket, token: str | None = Query(None)):
    db = SessionLocal()
    try:
        admin = _resolve_user_from_token(db, token)
        if not admin or admin.role != "admin":
            await ws.close(code=4401)
            return
        admin_name = admin.name.strip() or "پشتیبانی سوپرمارکت ولیعصر"
    finally:
        db.close()

    await manager.connect_admin(ws)
    await ws.send_json({"type": "connected", "online_sessions": list(manager.customer_sockets.keys())})

    try:
        while True:
            raw = await ws.receive_text()
            try:
                data = json.loads(raw)
            except Exception:
                continue

            ev_type = data.get("type")
            if ev_type == "ping":
                await ws.send_json({"type": "pong"})
                continue

            target_key = str(data.get("session_key") or "").strip()
            if not target_key:
                continue

            if ev_type == "typing":
                await manager.send_to_customer(target_key, {
                    "type": "typing",
                    "session_key": target_key,
                    "role": "admin",
                    "typing": bool(data.get("typing")),
                })
                continue

            if ev_type == "read":
                db = SessionLocal()
                try:
                    sess = db.query(ChatSession).filter(ChatSession.session_key == target_key).first()
                    if sess and sess.unread_admin:
                        sess.unread_admin = 0
                        db.commit()
                        db.refresh(sess)
                        sess_dto = serialize_chat_session(sess, online=manager.is_customer_online(target_key))
                        invalidate_dashboard()
                        await manager.broadcast_admins({"type": "session_update", "session": sess_dto})
                finally:
                    db.close()
                continue

            if ev_type == "message":
                body = str(data.get("body") or "").strip()
                if not body:
                    continue
                db = SessionLocal()
                try:
                    sess = db.query(ChatSession).filter(ChatSession.session_key == target_key).first()
                    if not sess:
                        continue
                    now = now_ms()
                    msg = ChatMessage(
                        session_id=sess.id,
                        sender_role="admin",
                        sender_name=admin_name,
                        body=body[:2000],
                        created_at=now,
                    )
                    db.add(msg)
                    sess.status = "open"
                    sess.last_message = msg.body[:240]
                    sess.last_message_at = now
                    sess.unread_admin = 0
                    if not manager.is_customer_online(target_key):
                        sess.unread_user = (sess.unread_user or 0) + 1
                    db.commit()
                    db.refresh(msg)
                    db.refresh(sess)

                    msg_dto = serialize_chat_message(msg, target_key)
                    sess_dto = serialize_chat_session(sess, online=manager.is_customer_online(target_key))
                    event = {"type": "message", "session_key": target_key, "message": msg_dto, "session": sess_dto}
                finally:
                    db.close()

                await manager.send_to_customer(target_key, event)
                invalidate_dashboard()
                await manager.broadcast_admins(event)
    except WebSocketDisconnect:
        manager.disconnect_admin(ws)
    except Exception:
        manager.disconnect_admin(ws)
