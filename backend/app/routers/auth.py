import re
import secrets
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..core.cache import invalidate_dashboard
from ..core.config import (
    DEV_SHOW_RESET_CODE,
    SMS_ENABLED,
    SMS_OTP_EXPIRE_MINUTES,
    SMS_OTP_LENGTH,
    SMS_OTP_RESEND_SECONDS,
    SMS_REQUIRE_REGISTER_OTP,
)
from ..core.database import get_db
from ..core.security import (
    create_tokens,
    decode_token,
    get_current_user,
    hash_password,
    verify_password,
)
from ..models.entities import PasswordReset, PhoneOtp, User, now_ms
from ..schemas.dto import (
    ForgotPasswordRequest,
    LoginRequest,
    PasswordChangeRequest,
    ProfilePatchRequest,
    RefreshRequest,
    RegisterOtpRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from ..services.serializers import serialize_user
from ..services.sms import normalize_ir_mobile, send_otp_sms
from ..services.uploads import save_user_avatar

router = APIRouter(prefix="/api/auth", tags=["auth"])


def normalize_phone(phone: str) -> str:
    return re.sub(r"[^0-9+]", "", phone.strip())


def _gen_otp_code(length: int = SMS_OTP_LENGTH) -> str:
    low = 10 ** (length - 1)
    span = 9 * low
    return str(low + secrets.randbelow(span))


def _find_user_by_identifier(db: Session, identifier: str) -> User | None:
    ident = identifier.strip()
    phone_norm = normalize_phone(ident)
    phone_ir = normalize_ir_mobile(ident)
    email_norm = ident.lower()
    return (
        db.query(User)
        .filter(or_(User.phone == phone_norm, User.phone == phone_ir, User.email == email_norm))
        .first()
    )


@router.post("/register/request-otp")
def request_register_otp(payload: RegisterOtpRequest, db: Session = Depends(get_db)):
    phone = normalize_ir_mobile(payload.phone)
    if len(phone) < 10 or not phone.startswith("09"):
        raise HTTPException(status_code=400, detail="لطفاً شماره موبایل معتبر وارد کنید (مثلاً 09123456789)")

    email = payload.email.strip().lower() if payload.email and payload.email.strip() else None
    if db.query(User).filter(User.phone == phone).first():
        raise HTTPException(status_code=409, detail="این شماره موبایل قبلاً ثبت‌نام شده است")
    if email and db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="این ایمیل قبلاً ثبت‌نام شده است")

    now = now_ms()
    latest = (
        db.query(PhoneOtp)
        .filter(PhoneOtp.phone == phone, PhoneOtp.purpose == "register")
        .order_by(PhoneOtp.created_at.desc())
        .first()
    )
    if latest:
        elapsed_sec = (now - latest.created_at) // 1000
        if elapsed_sec < SMS_OTP_RESEND_SECONDS:
            wait = int(SMS_OTP_RESEND_SECONDS - elapsed_sec)
            raise HTTPException(
                status_code=429,
                detail=f"لطفاً {wait} ثانیه دیگر برای ارسال مجدد کد صبر کنید",
            )

    # Mark previous active codes as used
    db.query(PhoneOtp).filter(
        PhoneOtp.phone == phone,
        PhoneOtp.purpose == "register",
        PhoneOtp.used == False,  # noqa: E712
    ).update({"used": True})

    code = _gen_otp_code(SMS_OTP_LENGTH)
    sms_res = send_otp_sms(phone, code)

    if SMS_ENABLED and not sms_res.get("ok") and not sms_res.get("skipped") and not DEV_SHOW_RESET_CODE:
        db.rollback()
        raise HTTPException(
            status_code=502,
            detail="خطا در ارسال پیامک کد تایید. لطفاً کمی بعد دوباره تلاش کنید.",
        )

    rec = PhoneOtp(
        phone=phone,
        purpose="register",
        code=code,
        provider_code=str(sms_res.get("provider_code") or ""),
        attempts=0,
        expires_at=now + SMS_OTP_EXPIRE_MINUTES * 60_000,
        used=False,
        created_at=now,
    )
    db.add(rec)
    db.commit()

    resp: dict = {
        "ok": True,
        "phone": phone,
        "expires_in_minutes": SMS_OTP_EXPIRE_MINUTES,
        "resend_after_seconds": SMS_OTP_RESEND_SECONDS,
        "sms_sent": bool(sms_res.get("ok")),
    }
    if DEV_SHOW_RESET_CODE or not SMS_ENABLED or sms_res.get("skipped"):
        resp["dev_code"] = rec.provider_code or code
    return resp


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    phone = normalize_ir_mobile(payload.phone)
    if len(phone) < 7:
        raise HTTPException(status_code=400, detail="شماره موبایل معتبر الزامی است")
    email = payload.email.strip().lower() if payload.email and payload.email.strip() else None

    if db.query(User).filter(User.phone == phone).first():
        raise HTTPException(status_code=409, detail="این شماره موبایل قبلاً ثبت‌نام شده است")
    if email and db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="این ایمیل قبلاً ثبت‌نام شده است")

    now = now_ms()

    user = User(
        phone=phone,
        email=email,
        password_hash=hash_password(payload.password),
        role="customer",
        name=payload.name.strip(),
        created_at=now,
        last_login_at=now,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    invalidate_dashboard()
    tokens = create_tokens(user)
    return {**tokens, "user": serialize_user(user)}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = _find_user_by_identifier(db, payload.identifier)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="شماره موبایل/ایمیل یا رمز عبور اشتباه است")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="حساب کاربری شما غیرفعال شده است")

    user.last_login_at = now_ms()
    db.commit()
    db.refresh(user)
    tokens = create_tokens(user)
    return {**tokens, "user": serialize_user(user)}


@router.post("/refresh")
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    data = decode_token(payload.refresh_token, "refresh")
    user = db.query(User).filter(User.id == int(data["sub"]), User.is_active == True).first()  # noqa: E712
    if not user:
        raise HTTPException(status_code=401, detail="User not active")
    tokens = create_tokens(user)
    return {**tokens, "user": serialize_user(user)}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = _find_user_by_identifier(db, payload.identifier)
    if not user or not user.is_active:
        raise HTTPException(status_code=404, detail="حسابی با این شماره موبایل یا ایمیل یافت نشد")

    db.query(PasswordReset).filter(PasswordReset.user_id == user.id, PasswordReset.used == False).update({"used": True})  # noqa: E712

    code = _gen_otp_code(SMS_OTP_LENGTH)
    sms_res = send_otp_sms(user.phone, code)
    effective_code = str(sms_res.get("provider_code") or code)

    now = now_ms()
    reset = PasswordReset(
        user_id=user.id,
        code=effective_code,
        expires_at=now + 15 * 60_000,
        used=False,
        created_at=now,
    )
    db.add(reset)
    db.commit()

    resp: dict = {"ok": True, "expires_in_minutes": 15, "sms_sent": bool(sms_res.get("ok"))}
    if DEV_SHOW_RESET_CODE or not SMS_ENABLED or sms_res.get("skipped"):
        resp["dev_code"] = effective_code
    return resp


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = _find_user_by_identifier(db, payload.identifier)
    if not user or not user.is_active:
        raise HTTPException(status_code=400, detail="کد بازیابی نامعتبر است")

    now = now_ms()
    submitted = re.sub(r"[^0-9]", "", payload.code.strip())
    rec = (
        db.query(PasswordReset)
        .filter(
            PasswordReset.user_id == user.id,
            PasswordReset.code == submitted,
            PasswordReset.used == False,  # noqa: E712
            PasswordReset.expires_at > now,
        )
        .order_by(PasswordReset.created_at.desc())
        .first()
    )
    if not rec:
        raise HTTPException(status_code=400, detail="کد بازیابی اشتباه یا منقضی شده است")

    user.password_hash = hash_password(payload.new_password)
    user.last_login_at = now
    rec.used = True
    db.commit()
    db.refresh(user)
    tokens = create_tokens(user)
    return {**tokens, "user": serialize_user(user)}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return serialize_user(user)


@router.patch("/me")
def update_me(
    payload: ProfilePatchRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.email is not None:
        email = payload.email.strip().lower() or None
        if email and email != user.email:
            clash = db.query(User).filter(User.email == email, User.id != user.id).first()
            if clash:
                raise HTTPException(status_code=409, detail="این ایمیل قبلاً استفاده شده است")
        user.email = email
    if payload.fit is not None:
        user.fit = payload.fit.model_dump()
    if payload.address is not None:
        user.address = payload.address.model_dump()
    if payload.wishlist is not None:
        user.wishlist = payload.wishlist[:100]
    if payload.bag is not None:
        user.bag = [b.model_dump() for b in payload.bag[:50]]
    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.post("/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    saved = await save_user_avatar(file, user.id)
    user.avatar = saved["url"]
    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.delete("/avatar")
def delete_avatar(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.avatar = ""
    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.post("/password")
def change_password(
    payload: PasswordChangeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="رمز عبور فعلی اشتباه است")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"ok": True}
