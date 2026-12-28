from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..models.entities import Coupon, now_ms
from ..schemas.dto import CouponValidateIn

router = APIRouter(prefix="/api/coupons", tags=["coupons"])


def evaluate_coupon(db: Session, code: str, subtotal: int) -> tuple[Coupon, int]:
    clean = code.strip().upper()
    if not clean:
        raise HTTPException(status_code=400, detail="Coupon code is empty")
    c = db.query(Coupon).filter(Coupon.code == clean, Coupon.active == True).first()  # noqa: E712
    if not c:
        raise HTTPException(status_code=404, detail="کد تخفیف معتبر نیست / Invalid coupon code")
    if c.expires_at and c.expires_at < now_ms():
        raise HTTPException(status_code=400, detail="کد تخفیف منقضی شده / Coupon expired")
    if c.usage_limit > 0 and c.used_count >= c.usage_limit:
        raise HTTPException(status_code=400, detail="ظرفیت کد تخفیف تکمیل شده / Coupon limit reached")
    if c.min_order > 0 and subtotal < c.min_order:
        raise HTTPException(
            status_code=400,
            detail=f"حداقل مبلغ سفارش برای این کد {c.min_order:,} تومان است",
        )

    if c.kind == "percent":
        discount = int(round(subtotal * (c.value / 100.0)))
        if c.max_discount > 0:
            discount = min(discount, c.max_discount)
    else:
        discount = int(c.value)

    discount = max(0, min(discount, subtotal))
    return c, discount


@router.post("/validate")
def validate_coupon(payload: CouponValidateIn, db: Session = Depends(get_db)):
    c, discount = evaluate_coupon(db, payload.code, payload.subtotal)
    return {
        "valid": True,
        "code": c.code,
        "kind": c.kind,
        "value": c.value,
        "discount": discount,
        "final_subtotal": max(0, payload.subtotal - discount),
    }
