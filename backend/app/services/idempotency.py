"""
Production-grade Payment & Order Idempotency Engine.

Guarantees:
1. Canonical SHA-256 request fingerprinting — detects accidental key reuse with a different payload (HTTP 409).
2. Atomic lock acquisition via DB UNIQUE(key, scope) constraint — eliminates double-click & concurrent race conditions.
3. Exact response replay on duplicate completed requests (with `Idempotency-Replayed: true` header).
4. Safe retry recovery if a previous attempt failed before completion (status='failed') or stale in-progress lock (>90s).
"""

import hashlib
import json
from typing import Any
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models.entities import IdempotencyKey, now_ms

IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000  # 24 hours
STALE_LOCK_MS = 90 * 1000                  # 90 seconds


def hash_payload(payload: Any) -> str:
    canonical = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def acquire_idempotency(
    db: Session,
    *,
    key: str | None,
    scope: str,
    payload: Any,
    user_id: int | None = None,
) -> tuple[IdempotencyKey | None, dict | None]:
    """
    Try to atomically acquire an idempotency lock.

    Returns:
      (record, None)        -> Lock acquired; caller should execute business logic then call `complete_idempotency()`.
      (record, cached_body) -> Already completed; caller MUST return `cached_body` immediately without re-executing!
      (None, None)          -> No Idempotency-Key provided (caller proceeds normally).
    """
    if not key or not key.strip():
        return None, None

    clean_key = key.strip()[:128]
    req_hash = hash_payload(payload)
    now = now_ms()

    # Clean up expired keys for this exact key/scope if stale
    existing = (
        db.query(IdempotencyKey)
        .filter(IdempotencyKey.key == clean_key, IdempotencyKey.scope == scope)
        .first()
    )
    if existing and existing.expires_at < now:
        db.delete(existing)
        db.commit()
        existing = None

    if existing is None:
        rec = IdempotencyKey(
            key=clean_key,
            scope=scope,
            user_id=user_id,
            request_hash=req_hash,
            status="in_progress",
            response_code=200,
            response_body=None,
            created_at=now,
            updated_at=now,
            expires_at=now + IDEMPOTENCY_TTL_MS,
        )
        db.add(rec)
        try:
            db.commit()
            db.refresh(rec)
            return rec, None
        except IntegrityError:
            db.rollback()
            # Concurrent request won the race to insert — reload and inspect!
            existing = (
                db.query(IdempotencyKey)
                .filter(IdempotencyKey.key == clean_key, IdempotencyKey.scope == scope)
                .first()
            )
            if not existing:
                raise HTTPException(status_code=409, detail="Concurrent request conflict; please retry.")

    # Verify fingerprint matches original request
    if existing.request_hash != req_hash:
        raise HTTPException(
            status_code=409,
            detail="کلید یکتایی (Idempotency-Key) قبلاً برای درخواست دیگری استفاده شده است.",
        )

    if existing.status == "completed" and existing.response_body is not None:
        return existing, existing.response_body

    if existing.status == "in_progress":
        # Allow takeover only if previous worker crashed (>90s stale)
        if now - existing.updated_at < STALE_LOCK_MS:
            raise HTTPException(
                status_code=409,
                detail="درخواست شما در حال پردازش است؛ لطفاً چند لحظه صبر کنید.",
            )

    # Failed or stale lock -> reset to in_progress and let caller safely retry
    existing.status = "in_progress"
    existing.updated_at = now
    db.commit()
    db.refresh(existing)
    return existing, None


def complete_idempotency(
    db: Session,
    rec: IdempotencyKey | None,
    response_body: dict,
    response_code: int = 200,
) -> None:
    if not rec:
        return
    rec.status = "completed"
    rec.response_code = response_code
    rec.response_body = response_body
    rec.updated_at = now_ms()
    db.commit()


def fail_idempotency(db: Session, rec: IdempotencyKey | None) -> None:
    if not rec:
        return
    try:
        db.rollback()
        row = db.query(IdempotencyKey).filter(IdempotencyKey.id == rec.id).first()
        if row:
            row.status = "failed"
            row.updated_at = now_ms()
            db.commit()
    except Exception:
        db.rollback()
