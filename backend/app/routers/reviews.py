import math
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.cache import cache_get, cache_set, invalidate_reviews
from ..core.config import CACHE_TTL_REVIEWS
from ..core.database import get_db
from ..core.security import get_current_user
from ..models.entities import Order, Product, Review, StoreSettings, User, now_ms
from ..schemas.dto import ReviewCreate
from ..services.serializers import serialize_review

router = APIRouter(prefix="/api/products", tags=["reviews"])


def get_rating_map(db: Session) -> dict[str, tuple[float, int]]:
    cached, hit = cache_get("ratings", "map")
    if hit and isinstance(cached, dict):
        return {k: (float(v[0]), int(v[1])) for k, v in cached.items()}

    rows = (
        db.query(Review.product_id, func.avg(Review.rating), func.count(Review.id))
        .filter(Review.approved == True)  # noqa: E712
        .group_by(Review.product_id)
        .all()
    )
    out = {pid: (float(avg or 0), int(cnt or 0)) for pid, avg, cnt in rows}
    cache_set("ratings", {k: [v[0], v[1]] for k, v in out.items()}, ttl=CACHE_TTL_REVIEWS, identifier="map")
    return out


@router.get("/{pid}/reviews")
def list_product_reviews(
    pid: str,
    response: Response,
    page: int = Query(1, ge=1),
    limit: int = Query(6, ge=1, le=50),
    db: Session = Depends(get_db),
):
    ns = f"reviews:{pid}"
    ident = f"p{page}:l{limit}"
    cached, hit = cache_get(ns, ident)
    if hit and isinstance(cached, dict):
        response.headers["X-Cache"] = "HIT"
        return cached

    q = db.query(Review).filter(Review.product_id == pid, Review.approved == True)  # noqa: E712
    total = q.count()
    pages = max(1, math.ceil(total / limit))
    rows = (
        q.order_by(Review.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    dist_rows = (
        db.query(Review.rating, func.count(Review.id))
        .filter(Review.product_id == pid, Review.approved == True)  # noqa: E712
        .group_by(Review.rating)
        .all()
    )
    dist = {str(i): 0 for i in range(1, 6)}
    weighted = 0
    for rating, cnt in dist_rows:
        dist[str(rating)] = int(cnt)
        weighted += int(rating) * int(cnt)
    avg_rating = round(weighted / total, 1) if total else 0.0

    result = {
        "items": [serialize_review(r) for r in rows],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "avg_rating": avg_rating,
        "distribution": dist,
    }
    cache_set(ns, result, ttl=CACHE_TTL_REVIEWS, identifier=ident)
    response.headers["X-Cache"] = "MISS"
    return result


@router.post("/{pid}/reviews")
def create_product_review(
    pid: str,
    payload: ReviewCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prod = db.query(Product).filter(Product.id == pid).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")

    settings = db.query(StoreSettings).filter(StoreSettings.id == 1).first()
    if settings and not settings.enable_reviews:
        raise HTTPException(status_code=400, detail="Reviews are disabled")

    user_orders = (
        db.query(Order)
        .filter(
            (Order.user_id == user.id) | (Order.customer_phone == user.phone),
            Order.status != "cancelled",
        )
        .all()
    )
    verified = any(
        any(it.get("id") == pid for it in (o.items or []))
        for o in user_orders
        if o.payment_status == "paid" or o.status == "delivered"
    )

    approved = True if (not settings or settings.auto_approve_reviews or user.role == "admin") else False

    review = Review(
        product_id=pid,
        user_id=user.id,
        author_name=user.name.strip() or user.phone,
        author_avatar=user.avatar or "",
        rating=payload.rating,
        title=payload.title.strip(),
        body=payload.body.strip(),
        verified_purchase=verified,
        approved=approved,
        created_at=now_ms(),
    )
    db.add(review)
    db.commit()
    db.refresh(review)
    invalidate_reviews(pid)
    return serialize_review(review)


@router.delete("/{pid}/reviews/{rid}")
def delete_own_review(
    pid: str,
    rid: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    r = db.query(Review).filter(Review.id == rid, Review.product_id == pid).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found")
    if r.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=403, detail="Not allowed")
    db.delete(r)
    db.commit()
    invalidate_reviews(pid)
    return {"ok": True}
