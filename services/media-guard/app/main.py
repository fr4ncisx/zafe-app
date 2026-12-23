import hmac
import io
import time
from typing import Annotated

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from PIL import Image, ImageOps

from app.config import settings
from app.detectors.barcodes import detect_barcode_boxes
from app.detectors.nsfw import moderate_image
from app.detectors.ocr import detect_ocr_lines
from app.schemas import AnalyzeResponse, HealthResponse

app = FastAPI(title="Zafe Media Guard", version="0.1.0")


def _is_supported_image(data: bytes) -> bool:
    if len(data) < 12:
        return False
    if data.startswith(b"\xff\xd8\xff"):
        return True
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return True
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True
    if data[4:8] == b"ftyp" and data[8:12] in (b"avif", b"avis", b"mif1"):
        return True
    return False


def _verify_token(provided: str | None) -> None:
    expected = settings.token
    if not expected:
        return
    if not provided or not hmac.compare_digest(provided, expected):
        raise HTTPException(status_code=401, detail="Invalid media guard token")


def _normalize_image(raw: bytes) -> tuple[Image.Image, bytes]:
    with Image.open(io.BytesIO(raw)) as opened:
        image = ImageOps.exif_transpose(opened).convert("RGB")
        image.thumbnail(
            (settings.max_image_dimension, settings.max_image_dimension),
            Image.Resampling.LANCZOS,
        )
        out = io.BytesIO()
        image.save(out, format="PNG")
        return image, out.getvalue()


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", service="media-guard", version=app.version)


@app.post("/v1/analyze", response_model=AnalyzeResponse)
def analyze(
    file: Annotated[UploadFile, File()],
    x_media_guard_token: Annotated[str | None, Header()] = None,
) -> AnalyzeResponse:
    _verify_token(x_media_guard_token)
    started = time.perf_counter()

    raw = file.file.read(settings.max_image_bytes + 1)
    if not raw:
        raise HTTPException(status_code=400, detail="Empty image payload")
    if len(raw) > settings.max_image_bytes:
        raise HTTPException(status_code=413, detail="Image exceeds maximum allowed size")
    if not _is_supported_image(raw):
        raise HTTPException(status_code=400, detail="Unsupported image format")

    try:
        image, png_bytes = _normalize_image(raw)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unreadable image payload") from exc

    moderation = moderate_image(png_bytes)
    if not moderation.ok:
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        return AnalyzeResponse(
            moderation=moderation,
            lines=[],
            boxes=[],
            width=image.width,
            height=image.height,
            elapsed_ms=elapsed_ms,
        )

    lines = detect_ocr_lines(image)
    boxes = detect_barcode_boxes(image)
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    return AnalyzeResponse(
        moderation=moderation,
        lines=lines,
        boxes=boxes,
        width=image.width,
        height=image.height,
        elapsed_ms=elapsed_ms,
    )
