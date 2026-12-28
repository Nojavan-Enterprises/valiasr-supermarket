import math
import secrets
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.cache import invalidate_dashboard
from ..core.database import get_db
from ..core.security import get_current_admin, get_current_user
from ..models.entities import SupportTicket, TicketMessage, User, now_ms
from ..schemas.dto import AdminTicketPatch, TicketCreate, TicketReplyIn
from ..services.serializers import serialize_ticket, serialize_ticket_message

router = APIRouter(tags=["tickets"])


def _gen_ticket_code(db: Session) -> str:
    for _ in range(20):
        code = f"TK-{1000 + secrets.randbelow(8999)}"
        if not db.query(SupportTicket).filter(SupportTicket.code == code).first():
            return code
    return f"TK-{secrets.token_hex(3).upper()}"


# ---------------- CUSTOMER ENDPOINTS ----------------
@router.get("/api/tickets")
def list_my_tickets(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50),
    status_filter: str = Query("all", alias="status"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    all_rows = (
        db.query(SupportTicket)
        .filter(SupportTicket.user_id == user.id)
        .order_by(SupportTicket.updated_at.desc())
        .all()
    )
    counts = {
        "all": len(all_rows),
        "open": sum(1 for t in all_rows if t.status in ("open", "pending")),
        "answered": sum(1 for t in all_rows if t.status == "answered"),
        "closed": sum(1 for t in all_rows if t.status == "closed"),
    }

    if status_filter == "open":
        filtered = [t for t in all_rows if t.status in ("open", "pending")]
    elif status_filter in ("answered", "closed"):
        filtered = [t for t in all_rows if t.status == status_filter]
    else:
        filtered = all_rows

    total = len(filtered)
    pages = max(1, math.ceil(total / limit))
    slice_rows = filtered[(page - 1) * limit : page * limit]
    tids = [t.id for t in slice_rows]
    msg_counts = (
        dict(
            db.query(TicketMessage.ticket_id, func.count(TicketMessage.id))
            .filter(TicketMessage.ticket_id.in_(tids))
            .group_by(TicketMessage.ticket_id)
            .all()
        )
        if tids
        else {}
    )

    return {
        "items": [serialize_ticket(t, message_count=msg_counts.get(t.id, 0)) for t in slice_rows],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "counts": counts,
    }


@router.post("/api/tickets", status_code=status.HTTP_201_CREATED)
def create_ticket(
    payload: TicketCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = now_ms()
    ticket = SupportTicket(
        code=_gen_ticket_code(db),
        user_id=user.id,
        customer_name=user.name.strip() or user.phone,
        customer_phone=user.phone,
        subject=payload.subject.strip(),
        category=payload.category,
        order_code=payload.order_code.strip().upper(),
        priority=payload.priority,
        status="open",
        created_at=now,
        updated_at=now,
    )
    db.add(ticket)
    db.flush()

    msg = TicketMessage(
        ticket_id=ticket.id,
        sender_id=user.id,
        sender_role="customer",
        sender_name=user.name.strip() or user.phone,
        body=payload.message.strip(),
        created_at=now,
    )
    db.add(msg)
    db.commit()
    db.refresh(ticket)
    db.refresh(msg)
    invalidate_dashboard()
    return serialize_ticket(ticket, messages=[msg], message_count=1)


@router.get("/api/tickets/{ticket_id}")
def get_my_ticket(
    ticket_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    t = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if t.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Access denied")
    msgs = (
        db.query(TicketMessage)
        .filter(TicketMessage.ticket_id == t.id)
        .order_by(TicketMessage.created_at.asc())
        .all()
    )
    return serialize_ticket(t, messages=msgs, message_count=len(msgs))


@router.post("/api/tickets/{ticket_id}/messages")
def reply_my_ticket(
    ticket_id: int,
    payload: TicketReplyIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    t = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if t.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Access denied")

    now = now_ms()
    msg = TicketMessage(
        ticket_id=t.id,
        sender_id=user.id,
        sender_role="customer",
        sender_name=user.name.strip() or user.phone,
        body=payload.body.strip(),
        created_at=now,
    )
    db.add(msg)
    t.status = "open"
    t.updated_at = now
    db.commit()
    db.refresh(msg)
    invalidate_dashboard()
    return serialize_ticket_message(msg)


@router.patch("/api/tickets/{ticket_id}/close")
def close_my_ticket(
    ticket_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    t = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if t.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Access denied")
    t.status = "closed"
    t.updated_at = now_ms()
    db.commit()
    db.refresh(t)
    invalidate_dashboard()
    return serialize_ticket(t)


# ---------------- ADMIN ENDPOINTS ----------------
@router.get("/api/admin/tickets")
def admin_list_tickets(
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=100),
    status_filter: str = Query("all", alias="status"),
    q: str = Query(""),
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    all_rows = db.query(SupportTicket).order_by(SupportTicket.updated_at.desc()).all()
    counts = {
        "all": len(all_rows),
        "open": sum(1 for t in all_rows if t.status == "open"),
        "pending": sum(1 for t in all_rows if t.status == "pending"),
        "answered": sum(1 for t in all_rows if t.status == "answered"),
        "closed": sum(1 for t in all_rows if t.status == "closed"),
    }

    term = q.strip().lower()
    filtered = []
    for t in all_rows:
        if status_filter != "all" and t.status != status_filter:
            continue
        if term:
            hay = f"{t.code} {t.subject} {t.customer_name} {t.customer_phone} {t.order_code} {t.category}".lower()
            if term not in hay:
                continue
        filtered.append(t)

    total = len(filtered)
    pages = max(1, math.ceil(total / limit))
    slice_rows = filtered[(page - 1) * limit : page * limit]
    tids = [t.id for t in slice_rows]
    msg_counts = (
        dict(
            db.query(TicketMessage.ticket_id, func.count(TicketMessage.id))
            .filter(TicketMessage.ticket_id.in_(tids))
            .group_by(TicketMessage.ticket_id)
            .all()
        )
        if tids
        else {}
    )

    return {
        "items": [serialize_ticket(t, message_count=msg_counts.get(t.id, 0)) for t in slice_rows],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "counts": counts,
    }


@router.get("/api/admin/tickets/{ticket_id}")
def admin_get_ticket(
    ticket_id: int,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    t = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    msgs = (
        db.query(TicketMessage)
        .filter(TicketMessage.ticket_id == t.id)
        .order_by(TicketMessage.created_at.asc())
        .all()
    )
    return serialize_ticket(t, messages=msgs, message_count=len(msgs))


@router.post("/api/admin/tickets/{ticket_id}/messages")
def admin_reply_ticket(
    ticket_id: int,
    payload: TicketReplyIn,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    t = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    now = now_ms()
    msg = TicketMessage(
        ticket_id=t.id,
        sender_id=admin.id,
        sender_role="admin",
        sender_name=admin.name.strip() or "پشتیبانی سوپرمارکت ولیعصر",
        body=payload.body.strip(),
        created_at=now,
    )
    db.add(msg)
    t.status = "answered"
    t.updated_at = now
    db.commit()
    db.refresh(msg)
    invalidate_dashboard()
    return serialize_ticket_message(msg)


@router.patch("/api/admin/tickets/{ticket_id}")
def admin_patch_ticket(
    ticket_id: int,
    payload: AdminTicketPatch,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    t = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if payload.status is not None:
        t.status = payload.status
    if payload.priority is not None:
        t.priority = payload.priority
    t.updated_at = now_ms()
    db.commit()
    db.refresh(t)
    invalidate_dashboard()
    return serialize_ticket(t)
