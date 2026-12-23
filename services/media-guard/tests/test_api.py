from io import BytesIO
from pathlib import Path

import zxingcpp
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

from app import main as main_module
from app.config import settings
from app.schemas import ModerationResult

client = TestClient(main_module.app)
REPO_FIXTURES = Path(__file__).resolve().parents[3] / "tests" / "fixtures"


def _make_png(width: int = 120, height: int = 80) -> bytes:
    buf = BytesIO()
    Image.new("RGB", (width, height), color=(240, 245, 240)).save(buf, format="PNG")
    return buf.getvalue()


def _make_document_png(lines: list[str]) -> bytes:
    img = Image.new("RGB", (640, 260), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    font = ImageFont.load_default(size=36)
    y = 32
    for line in lines:
        draw.text((36, y), line, fill=(10, 10, 10), font=font)
        y += 64
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_qr_png(payload: str) -> bytes:
    qr_array = zxingcpp.write_barcode(zxingcpp.BarcodeFormat.QRCode, payload, width=220, height=220)
    qr_img = Image.fromarray(qr_array).convert("RGB")
    canvas = Image.new("RGB", (320, 320), color=(255, 255, 255))
    canvas.paste(qr_img, (50, 50))
    buf = BytesIO()
    canvas.save(buf, format="PNG")
    return buf.getvalue()


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "service": "media-guard", "version": "0.1.0"}


def test_rejects_invalid_token(monkeypatch):
    monkeypatch.setattr(settings, "token", "secret-token")
    res = client.post(
        "/v1/analyze",
        files={"file": ("test.png", _make_png(), "image/png")},
        headers={"X-Media-Guard-Token": "wrong"},
    )
    assert res.status_code == 401


def test_rejects_unsupported_format(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    res = client.post(
        "/v1/analyze",
        files={"file": ("bad.txt", b"not an image at all", "text/plain")},
    )
    assert res.status_code == 400


def test_rejects_oversized_payload(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    monkeypatch.setattr(settings, "max_image_bytes", 100)
    res = client.post(
        "/v1/analyze",
        files={"file": ("big.png", _make_png(400, 400), "image/png")},
    )
    assert res.status_code == 413


def test_analyze_short_circuits_when_nsfw_blocked(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    ocr_called = False
    barcode_called = False

    def _fail_ocr(_):
        nonlocal ocr_called
        ocr_called = True
        return []

    def _fail_barcodes(_):
        nonlocal barcode_called
        barcode_called = True
        return []

    monkeypatch.setattr(
        main_module,
        "moderate_image",
        lambda _: ModerationResult(ok=False, reason="nsfw", ambiguous=False, scores=[]),
    )
    monkeypatch.setattr(main_module, "detect_ocr_lines", _fail_ocr)
    monkeypatch.setattr(main_module, "detect_barcode_boxes", _fail_barcodes)

    res = client.post(
        "/v1/analyze",
        files={"file": ("test.png", _make_png(), "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["moderation"]["ok"] is False
    assert body["moderation"]["reason"] == "nsfw"
    assert body["lines"] == []
    assert body["boxes"] == []
    assert ocr_called is False
    assert barcode_called is False


def test_analyze_fails_closed_when_nsfw_detector_unavailable(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    monkeypatch.setattr(
        main_module,
        "moderate_image",
        lambda _: ModerationResult(ok=False, reason="unavailable", ambiguous=False, scores=[]),
    )
    res = client.post(
        "/v1/analyze",
        files={"file": ("test.png", _make_png(), "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["moderation"]["ok"] is False
    assert body["moderation"]["reason"] == "unavailable"
    assert body["lines"] == []
    assert body["boxes"] == []


def test_analyze_passes_ambiguous_nsfw_flag(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    monkeypatch.setattr(
        main_module,
        "moderate_image",
        lambda _: ModerationResult(ok=True, reason=None, ambiguous=True, scores=[]),
    )
    res = client.post(
        "/v1/analyze",
        files={"file": ("test.png", _make_png(), "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["moderation"]["ok"] is True
    assert body["moderation"]["ambiguous"] is True


def _make_jpeg(width: int = 320, height: int = 240) -> bytes:
    buf = BytesIO()
    Image.new("RGB", (width, height), color=(210, 225, 210)).save(buf, format="JPEG")
    return buf.getvalue()


def test_analyze_real_fixture_image(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    fixture = REPO_FIXTURES / "listing-photo.jpg"
    payload = fixture.read_bytes() if fixture.exists() else _make_jpeg()
    res = client.post(
        "/v1/analyze",
        files={"file": ("listing-photo.jpg", payload, "image/jpeg")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["moderation"]["ok"] is True
    assert body["width"] > 0
    assert body["height"] > 0
    assert isinstance(body["lines"], list)
    assert isinstance(body["boxes"], list)


def test_analyze_detects_dni_document_ocr(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    png = _make_document_png(["DNI 35.123.456", "CUIL 20-35123456-7"])
    res = client.post(
        "/v1/analyze",
        files={"file": ("dni.png", png, "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["moderation"]["ok"] is True
    combined_text = " ".join(line["text"] for line in body["lines"])
    assert "35.123.456" in combined_text or "35123456" in combined_text
    assert len(body["lines"]) >= 1
    assert all(line["box"]["width"] > 0 and line["box"]["height"] > 0 for line in body["lines"])


def test_analyze_detects_credit_card_ocr(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    png = _make_document_png(["4540 1234 5678 9012", "VTO 12/28"])
    res = client.post(
        "/v1/analyze",
        files={"file": ("card.png", png, "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["moderation"]["ok"] is True
    combined_text = " ".join(line["text"] for line in body["lines"])
    assert "4540" in combined_text
    assert "9012" in combined_text
    assert len(body["lines"]) >= 1


def test_analyze_detects_qr_barcode_without_leaking_payload(monkeypatch):
    monkeypatch.setattr(settings, "token", "")
    secret_payload = "0035123456@PEREZ@JUAN@M@35123456@A@01/01/1990"
    png = _make_qr_png(secret_payload)
    res = client.post(
        "/v1/analyze",
        files={"file": ("qr-dni.png", png, "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["moderation"]["ok"] is True
    assert len(body["boxes"]) >= 1
    assert secret_payload not in res.text
    assert "PEREZ" not in res.text
