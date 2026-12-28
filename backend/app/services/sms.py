"""
MeliPayamak Console SMS Integration (console.melipayamak.com).

Supports:
1. OTP SMS:    POST /api/send/otp/{TOKEN}    body: {"to": "09...", "with": 5824}
2. Simple SMS: POST /api/send/simple/{TOKEN} body: {"from": "5000xxx", "to": "09...", "text": "..."}

All credentials & toggles are controlled via `.env`.
Order lifecycle SMS messages dispatch in non-blocking daemon threads so checkout & admin updates stay instant.
"""

import json
import re
import threading
import urllib.error
import urllib.request
from typing import Any

from ..core.config import (
    MELIPAYAMAK_API_BASE,
    MELIPAYAMAK_FROM,
    MELIPAYAMAK_OTP_SEND_WITH,
    MELIPAYAMAK_OTP_URL,
    MELIPAYAMAK_SIMPLE_URL,
    MELIPAYAMAK_TOKEN,
    SMS_ENABLED,
    SMS_NOTIFY_ORDER_CREATED,
    SMS_NOTIFY_ORDER_STATUS,
    SMS_REQUIRE_REGISTER_OTP,
    SMS_TIMEOUT_SECONDS,
)


def normalize_ir_mobile(phone: str) -> str:
    digits = re.sub(r"[^0-9]", "", (phone or "").strip())
    if digits.startswith("0098") and len(digits) >= 14:
        digits = "0" + digits[4:]
    elif digits.startswith("98") and len(digits) == 12:
        digits = "0" + digits[2:]
    elif digits.startswith("9") and len(digits) == 10:
        digits = "0" + digits
    return digits


def _otp_endpoint() -> str:
    if MELIPAYAMAK_OTP_URL:
        return MELIPAYAMAK_OTP_URL
    if MELIPAYAMAK_TOKEN and MELIPAYAMAK_TOKEN != "your-melipayamak-console-token":
        return f"{MELIPAYAMAK_API_BASE}/otp/{MELIPAYAMAK_TOKEN}"
    return ""


def _simple_endpoint() -> str:
    if MELIPAYAMAK_SIMPLE_URL:
        return MELIPAYAMAK_SIMPLE_URL
    if MELIPAYAMAK_TOKEN and MELIPAYAMAK_TOKEN != "your-melipayamak-console-token":
        return f"{MELIPAYAMAK_API_BASE}/simple/{MELIPAYAMAK_TOKEN}"
    return ""


def _is_configured_otp() -> bool:
    return bool(SMS_ENABLED and _otp_endpoint())


def _is_configured_simple() -> bool:
    return bool(SMS_ENABLED and _simple_endpoint() and MELIPAYAMAK_FROM and MELIPAYAMAK_FROM != "5000xxx")


def _post_json(url: str, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "ValiasrSupermarket/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=SMS_TIMEOUT_SECONDS) as resp:
        status_code = getattr(resp, "status", 200)
        raw = resp.read().decode("utf-8", errors="replace").strip()
        try:
            body = json.loads(raw) if raw else {}
        except Exception:
            body = {"raw": raw}
        return status_code, body if isinstance(body, dict) else {"raw": body}


def send_otp_sms(phone: str, code: str) -> dict[str, Any]:
    """Send verification OTP via MeliPayamak `/api/send/otp/{TOKEN}`."""
    to = normalize_ir_mobile(phone)
    url = _otp_endpoint()
    if not SMS_ENABLED or not url:
        print(f"[VALIASR SMS OTP - DEV/SKIPPED] to={to} code={code}")
        return {"ok": False, "skipped": True, "provider_code": "", "status": "SMS not configured"}

    payload: dict[str, Any] = {"to": to}
    if MELIPAYAMAK_OTP_SEND_WITH:
        try:
            payload["with"] = int(code)
        except ValueError:
            payload["with"] = code

    try:
        http_code, body = _post_json(url, payload)
        returned_code = str(body.get("code") or "").strip()
        status_msg = str(body.get("status") or "").strip()
        ok = 200 <= http_code < 300 and (bool(returned_code) or "موفق" in status_msg or not status_msg)
        provider_code = returned_code if (returned_code.isdigit() and 4 <= len(returned_code) <= 8) else ""
        if not ok:
            print(f"[VALIASR SMS OTP ERROR] to={to} http={http_code} body={body}")
        else:
            print(f"[VALIASR SMS OTP SENT] to={to} status={status_msg or 'OK'}")
        return {
            "ok": ok,
            "skipped": False,
            "provider_code": provider_code,
            "status": status_msg or ("sent" if ok else "failed"),
        }
    except urllib.error.HTTPError as exc:
        err_raw = exc.read().decode("utf-8", errors="replace")[:300]
        print(f"[VALIASR SMS OTP HTTP ERROR] to={to} code={exc.code} body={err_raw}")
        return {"ok": False, "skipped": False, "provider_code": "", "status": f"HTTP {exc.code}"}
    except Exception as exc:
        print(f"[VALIASR SMS OTP EXCEPTION] to={to} err={exc}")
        return {"ok": False, "skipped": False, "provider_code": "", "status": str(exc)}


def send_simple_sms(phone: str, text: str) -> dict[str, Any]:
    """Send transactional SMS via MeliPayamak `/api/send/simple/{TOKEN}`."""
    to = normalize_ir_mobile(phone)
    url = _simple_endpoint()
    if not SMS_ENABLED or not url or not MELIPAYAMAK_FROM:
        print(f"[VALIASR SMS SIMPLE - DEV/SKIPPED] to={to} text={text!r}")
        return {"ok": False, "skipped": True, "recId": None, "status": "SMS not configured"}

    payload = {
        "from": MELIPAYAMAK_FROM,
        "to": to,
        "text": text,
    }
    try:
        http_code, body = _post_json(url, payload)
        rec_id = body.get("recId")
        status_msg = str(body.get("status") or "").strip()
        ok = 200 <= http_code < 300 and (rec_id is not None or "موفق" in status_msg or not status_msg)
        if not ok:
            print(f"[VALIASR SMS SIMPLE ERROR] to={to} http={http_code} body={body}")
        else:
            print(f"[VALIASR SMS SIMPLE SENT] to={to} recId={rec_id}")
        return {"ok": ok, "skipped": False, "recId": rec_id, "status": status_msg or ("sent" if ok else "failed")}
    except urllib.error.HTTPError as exc:
        err_raw = exc.read().decode("utf-8", errors="replace")[:300]
        print(f"[VALIASR SMS SIMPLE HTTP ERROR] to={to} code={exc.code} body={err_raw}")
        return {"ok": False, "skipped": False, "recId": None, "status": f"HTTP {exc.code}"}
    except Exception as exc:
        print(f"[VALIASR SMS SIMPLE EXCEPTION] to={to} err={exc}")
        return {"ok": False, "skipped": False, "recId": None, "status": str(exc)}


def send_simple_sms_async(phone: str, text: str) -> None:
    """Fire-and-forget background SMS dispatch so API requests never stall."""
    if not phone or not text:
        return
    t = threading.Thread(target=send_simple_sms, args=(phone, text), daemon=True)
    t.start()


def build_order_sms_text(
    *,
    stage: str,
    code: str,
    customer_name: str = "",
    total: int = 0,
    ref_id: str = "",
    delivery_slot: str = "",
    brand_name: str = "سوپرمارکت ولیعصر",
) -> str:
    greet = f"{customer_name} عزیز،\n" if customer_name else ""
    slot_line = f"\nزمان تحویل: {delivery_slot}" if delivery_slot else ""
    amt = f"{int(total):,}"

    if stage == "order_placed_cod":
        return (
            f"{brand_name}\n"
            f"{greet}سفارش {code} (پرداخت درب منزل) با موفقیت ثبت شد.\n"
            f"مبلغ قابل پرداخت: {amt} تومان{slot_line}\n"
            f"به‌زودی آماده‌سازی و ارسال می‌شود."
        )
    if stage == "order_paid_online":
        ref_txt = f" | کد پیگیری: {ref_id}" if ref_id else ""
        return (
            f"{brand_name}\n"
            f"{greet}پرداخت سفارش {code} با موفقیت انجام شد.\n"
            f"مبلغ: {amt} تومان{ref_txt}{slot_line}\n"
            f"سفارش شما در صف آماده‌سازی قرار گرفت."
        )
    if stage == "confirmed":
        return (
            f"{brand_name}\n"
            f"{greet}سفارش {code} تایید شد و هم‌اکنون در حال آماده‌سازی و بسته‌بندی است."
        )
    if stage == "shipped":
        return (
            f"{brand_name}\n"
            f"{greet}سفارش {code} تحویل پیک شد و به‌زودی به آدرس شما می‌رسد."
        )
    if stage == "delivered":
        return (
            f"{brand_name}\n"
            f"{greet}سفارش {code} با موفقیت تحویل داده شد.\n"
            f"از خرید شما سپاسگزاریم."
        )
    if stage == "cancelled":
        return (
            f"{brand_name}\n"
            f"{greet}سفارش {code} لغو شد. در صورت نیاز با پشتیبانی {brand_name} در تماس باشید."
        )
    return ""


def notify_order_stage(
    *,
    stage: str,
    phone: str,
    code: str,
    customer_name: str = "",
    total: int = 0,
    ref_id: str = "",
    delivery_slot: str = "",
    brand_name: str = "سوپرمارکت ولیعصر",
) -> None:
    if stage in ("order_placed_cod", "order_paid_online") and not SMS_NOTIFY_ORDER_CREATED:
        return
    if stage in ("confirmed", "shipped", "delivered", "cancelled") and not SMS_NOTIFY_ORDER_STATUS:
        return
    msg = build_order_sms_text(
        stage=stage,
        code=code,
        customer_name=customer_name,
        total=total,
        ref_id=ref_id,
        delivery_slot=delivery_slot,
        brand_name=brand_name,
    )
    if msg:
        send_simple_sms_async(phone, msg)


def get_sms_status() -> dict[str, Any]:
    return {
        "enabled": bool(SMS_ENABLED),
        "provider": "melipayamak",
        "otp_configured": _is_configured_otp(),
        "simple_configured": _is_configured_simple(),
        "sender": MELIPAYAMAK_FROM or "",
        "require_register_otp": bool(SMS_REQUIRE_REGISTER_OTP),
        "notify_order_created": bool(SMS_NOTIFY_ORDER_CREATED),
        "notify_order_status": bool(SMS_NOTIFY_ORDER_STATUS),
    }
