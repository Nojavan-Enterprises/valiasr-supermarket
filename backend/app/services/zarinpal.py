import asyncio
import json
import secrets
import urllib.error
import urllib.parse
import urllib.request

from ..core.config import (
    FRONTEND_URL,
    ZARINPAL_FALLBACK_MOCK,
    ZARINPAL_MERCHANT_ID,
    ZARINPAL_SANDBOX,
)


def _base_host() -> str:
    return "https://sandbox.zarinpal.com" if ZARINPAL_SANDBOX else "https://payment.zarinpal.com"


def _post_json(url: str, payload: dict, timeout: float = 12.0) -> dict:
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "TiffanyByVanda/2.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw)


async def request_payment(
    *,
    reference_id: str,
    amount_toman: int,
    description: str,
    callback_param: str = "session",
    callback_base_url: str | None = None,
    mobile: str = "",
    email: str = "",
) -> dict:
    base_fe = (callback_base_url or FRONTEND_URL).rstrip("/")
    callback_url = f"{base_fe}/payment/callback?{callback_param}={urllib.parse.quote(reference_id)}"
    amount_irt = max(1000, int(amount_toman))

    payload: dict = {
        "merchant_id": ZARINPAL_MERCHANT_ID,
        "amount": amount_irt,
        "currency": "IRT",
        "callback_url": callback_url,
        "description": description[:255],
    }
    meta: dict = {"order_id": reference_id}
    if mobile:
        meta["mobile"] = mobile
    if email:
        meta["email"] = email
    payload["metadata"] = meta

    endpoint = f"{_base_host()}/pg/v4/payment/request.json"
    try:
        res = await asyncio.to_thread(_post_json, endpoint, payload)
        data = res.get("data") or {}
        if isinstance(data, dict) and data.get("code") == 100 and data.get("authority"):
            authority = str(data["authority"])
            return {
                "authority": authority,
                "payment_url": f"{_base_host()}/pg/StartPay/{authority}",
                "mode": "zarinpal_sandbox" if ZARINPAL_SANDBOX else "zarinpal_live",
                "amount": amount_irt,
            }
        errors = res.get("errors")
        raise RuntimeError(f"ZarinPal rejected request: {errors or data}")
    except Exception as exc:
        if not ZARINPAL_FALLBACK_MOCK:
            raise RuntimeError(str(exc)) from exc
        authority = f"LOCAL-SBX-{secrets.token_hex(12).upper()}"
        qs = urllib.parse.urlencode(
            {callback_param: reference_id, "authority": authority, "amount": str(amount_irt)}
        )
        return {
            "authority": authority,
            "payment_url": f"{base_fe}/payment/sandbox?{qs}",
            "mode": "local_sandbox",
            "amount": amount_irt,
        }


async def verify_payment(*, authority: str, amount_toman: int) -> dict:
    amount_irt = max(1000, int(amount_toman))

    if authority.startswith("LOCAL-SBX-"):
        ref_id = str(10000000 + secrets.randbelow(89999999))
        return {
            "verified": True,
            "code": 100,
            "ref_id": ref_id,
            "card_pan": "5022-29**-****-5995",
        }

    endpoint = f"{_base_host()}/pg/v4/payment/verify.json"
    payload = {
        "merchant_id": ZARINPAL_MERCHANT_ID,
        "amount": amount_irt,
        "authority": authority,
    }
    try:
        res = await asyncio.to_thread(_post_json, endpoint, payload)
        data = res.get("data") or {}
        code = data.get("code") if isinstance(data, dict) else None
        if code in (100, 101):
            return {
                "verified": True,
                "code": code,
                "ref_id": str(data.get("ref_id", "")),
                "card_pan": str(data.get("card_pan", "")),
            }
        return {
            "verified": False,
            "code": code,
            "detail": str(res.get("errors") or data.get("message") or "Verification failed"),
        }
    except Exception as exc:
        return {"verified": False, "code": -1, "detail": str(exc)}
