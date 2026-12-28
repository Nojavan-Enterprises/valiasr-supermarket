import re
from datetime import datetime, timedelta, timezone
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..models.entities import Order, StoreSettings

def _normalize_phone(phone: str) -> str:
    return re.sub(r"[^0-9+]", "", (phone or "").strip())

TEHRAN_TZ = timezone(timedelta(hours=3, minutes=30))


def _parse_hhmm(val: str, fallback: int) -> int:
    try:
        parts = (val or "").strip().split(":")
        h = int(parts[0])
        m = int(parts[1]) if len(parts) > 1 else 0
        if 0 <= h <= 23 and 0 <= m <= 59:
            return h * 60 + m
    except Exception:
        pass
    return fallback


def compute_store_availability(settings: StoreSettings | None) -> dict:
    now_ir = datetime.now(TEHRAN_TZ)
    tehran_hhmm = now_ir.strftime("%H:%M")

    if not settings:
        return {
            "is_open_now": True,
            "closed_reason": "",
            "open_time": "08:00",
            "close_time": "23:30",
            "schedule_enabled": False,
            "tehran_time": tehran_hhmm,
        }

    open_time = (getattr(settings, "open_time", None) or "08:00").strip()
    close_time = (getattr(settings, "close_time", None) or "23:30").strip()
    schedule_enabled = bool(getattr(settings, "schedule_enabled", False))

    if not bool(settings.store_open):
        return {
            "is_open_now": False,
            "closed_reason": "manual",
            "open_time": open_time,
            "close_time": close_time,
            "schedule_enabled": schedule_enabled,
            "tehran_time": tehran_hhmm,
        }

    if not schedule_enabled:
        return {
            "is_open_now": True,
            "closed_reason": "",
            "open_time": open_time,
            "close_time": close_time,
            "schedule_enabled": False,
            "tehran_time": tehran_hhmm,
        }

    cur_min = now_ir.hour * 60 + now_ir.minute
    open_min = _parse_hhmm(open_time, 8 * 60)
    close_min = _parse_hhmm(close_time, 23 * 60 + 30)

    if open_min == close_min:
        is_open = True
    elif open_min < close_min:
        is_open = open_min <= cur_min < close_min
    else:
        # Overnight schedule (e.g. 09:00 to 02:00)
        is_open = cur_min >= open_min or cur_min < close_min

    return {
        "is_open_now": is_open,
        "closed_reason": "" if is_open else "outside_hours",
        "open_time": open_time,
        "close_time": close_time,
        "schedule_enabled": True,
        "tehran_time": tehran_hhmm,
    }


def compute_loyalty_shipping(
    db: Session,
    settings: StoreSettings | None,
    *,
    user_id: int | None = None,
    phone: str = "",
) -> dict:
    """
    After every `N` valid (non-cancelled) purchases, ONLY the next 1 purchase (order N+1, 2N+2, ...)
    receives free shipping, then it returns to normal pricing for the next N purchases.
    Example with N=4:
      prior=0 (1st order) -> normal, 4 left
      prior=1 (2nd order) -> normal, 3 left
      prior=2 (3rd order) -> normal, 2 left
      prior=3 (4th order) -> normal, 1 left
      prior=4 (5th order) -> FREE SHIPPING! (eligible=True, remaining=0)
      prior=5 (6th order) -> normal, 4 left
      prior=9 (10th order) -> FREE SHIPPING!
    """
    every_n = int(getattr(settings, "free_shipping_every_n_orders", 0) or 0) if settings else 0
    if every_n <= 0:
        return {
            "every_n": 0,
            "prior_orders": 0,
            "cycle_progress": 0,
            "remaining_for_free": 0,
            "free_shipping_eligible": False,
        }

    phone_norm = _normalize_phone(phone) if phone else ""
    filters = []
    if user_id:
        filters.append(Order.user_id == user_id)
    if phone_norm and len(phone_norm) >= 7:
        filters.append(Order.customer_phone == phone_norm)

    if not filters:
        return {
            "every_n": every_n,
            "prior_orders": 0,
            "cycle_progress": 0,
            "remaining_for_free": every_n,
            "free_shipping_eligible": False,
        }

    prior = (
        db.query(Order)
        .filter(or_(*filters), Order.status != "cancelled")
        .count()
    )
    cycle_len = every_n + 1
    cycle_pos = prior % cycle_len
    eligible = prior > 0 and cycle_pos == every_n
    remaining = 0 if eligible else (every_n - cycle_pos)

    return {
        "every_n": every_n,
        "prior_orders": prior,
        "cycle_progress": cycle_pos,
        "remaining_for_free": remaining,
        "free_shipping_eligible": eligible,
    }


def overlay_live_store_hours(settings_dict: dict) -> dict:
    """Recompute live Tehran working-hours fields on a cached settings dictionary."""
    if not isinstance(settings_dict, dict):
        return settings_dict
    now_ir = datetime.now(TEHRAN_TZ)
    tehran_hhmm = now_ir.strftime("%H:%M")
    store_open = bool(settings_dict.get("store_open", True))
    schedule_enabled = bool(settings_dict.get("schedule_enabled", False))
    open_time = str(settings_dict.get("open_time") or "08:00").strip()
    close_time = str(settings_dict.get("close_time") or "23:30").strip()

    if not store_open:
        is_open, reason = False, "manual"
    elif not schedule_enabled:
        is_open, reason = True, ""
    else:
        cur_min = now_ir.hour * 60 + now_ir.minute
        open_min = _parse_hhmm(open_time, 8 * 60)
        close_min = _parse_hhmm(close_time, 23 * 60 + 30)
        if open_min == close_min:
            is_open = True
        elif open_min < close_min:
            is_open = open_min <= cur_min < close_min
        else:
            is_open = cur_min >= open_min or cur_min < close_min
        reason = "" if is_open else "outside_hours"

    return {
        **settings_dict,
        "is_open_now": is_open,
        "closed_reason": reason,
        "tehran_time": tehran_hhmm,
    }
