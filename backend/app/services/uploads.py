import io
import secrets
from pathlib import Path
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps

from ..core.config import UPLOAD_DIR

MAX_BYTES = 10 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"}


async def _decode_upload(file: UploadFile) -> Image.Image:
    if file.content_type and file.content_type.lower() not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported image format (use JPG, PNG, or WebP)")
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty file")
    if len(raw) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Image too large (max 10 MB)")
    try:
        im = Image.open(io.BytesIO(raw))
        return ImageOps.exif_transpose(im).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Could not decode image")


async def save_product_photo(file: UploadFile) -> dict:
    im = await _decode_upload(file)
    slug = f"p-{secrets.token_hex(8)}"
    out_dir: Path = UPLOAD_DIR / "p"
    out_dir.mkdir(parents=True, exist_ok=True)
    for target_w, quality in ((960, 82), (480, 78)):
        w, h = im.size
        resized = im.resize((target_w, round(h * target_w / w)), Image.LANCZOS) if w > target_w else im.copy()
        resized.save(out_dir / f"{slug}-{target_w}.webp", "WEBP", quality=quality, method=6)
    return {
        "base": f"/uploads/p/{slug}",
        "preview": f"/uploads/p/{slug}-480.webp",
        "full": f"/uploads/p/{slug}-960.webp",
    }


async def save_story_photo(file: UploadFile) -> dict:
    im = await _decode_upload(file)
    slug = f"st-{secrets.token_hex(8)}"
    out_dir: Path = UPLOAD_DIR / "stories"
    out_dir.mkdir(parents=True, exist_ok=True)
    for target_w, quality in ((1080, 84), (720, 80)):
        w, h = im.size
        resized = im.resize((target_w, round(h * target_w / w)), Image.LANCZOS) if w > target_w else im.copy()
        resized.save(out_dir / f"{slug}-{target_w}.webp", "WEBP", quality=quality, method=6)
    return {
        "base": f"/uploads/stories/{slug}",
        "preview": f"/uploads/stories/{slug}-720.webp",
        "full": f"/uploads/stories/{slug}-1080.webp",
    }


async def save_user_avatar(file: UploadFile, user_id: int) -> dict:
    im = await _decode_upload(file)
    # Center-crop square 256x256 crisp WebP
    avatar = ImageOps.fit(im, (256, 256), method=Image.LANCZOS, centering=(0.5, 0.35))
    out_dir: Path = UPLOAD_DIR / "avatars"
    out_dir.mkdir(parents=True, exist_ok=True)
    filename = f"u{user_id}-{secrets.token_hex(6)}.webp"
    avatar.save(out_dir / filename, "WEBP", quality=84, method=6)
    return {"url": f"/uploads/avatars/{filename}"}


async def save_brand_logo(file: UploadFile) -> dict:
    if file.content_type and file.content_type.lower() not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported image format")
    raw = await file.read()
    if not raw or len(raw) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Invalid file size")
    try:
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGBA")
        im.thumbnail((640, 240), Image.LANCZOS)
        out_dir: Path = UPLOAD_DIR / "brand"
        out_dir.mkdir(parents=True, exist_ok=True)
        fname = f"logo-{secrets.token_hex(6)}.png"
        im.save(out_dir / fname, "PNG", optimize=True)
        return {"url": f"/uploads/brand/{fname}"}
    except Exception:
        raise HTTPException(status_code=400, detail="Could not decode logo image")


async def save_category_photo(file: UploadFile) -> dict:
    im = await _decode_upload(file)
    # Center-crop square 480x480 crisp WebP for category circles & tiles
    sq = ImageOps.fit(im, (480, 480), method=Image.LANCZOS, centering=(0.5, 0.5))
    out_dir: Path = UPLOAD_DIR / "categories"
    out_dir.mkdir(parents=True, exist_ok=True)
    fname = f"cat-{secrets.token_hex(6)}.webp"
    sq.save(out_dir / fname, "WEBP", quality=85, method=6)
    return {"url": f"/uploads/categories/{fname}"}


async def save_banner_photo(file: UploadFile, slot: str = "hero") -> dict:
    im = await _decode_upload(file)
    max_w = 1600 if slot == "hero" else 960
    w, h = im.size
    if w > max_w:
        im = im.resize((max_w, round(h * max_w / w)), Image.LANCZOS)
    out_dir: Path = UPLOAD_DIR / "banners"
    out_dir.mkdir(parents=True, exist_ok=True)
    fname = f"bn-{secrets.token_hex(7)}.webp"
    im.save(out_dir / fname, "WEBP", quality=88, method=6)
    return {"url": f"/uploads/banners/{fname}"}
