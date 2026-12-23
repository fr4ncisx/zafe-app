from functools import lru_cache

import numpy as np
from PIL import Image

from app.config import settings
from app.schemas import RecognizedLine, RedactionBox


@lru_cache(maxsize=1)
def _get_ocr():
    from rapidocr_onnxruntime import RapidOCR

    return RapidOCR()


def _clamp_box(
    x0: float, y0: float, x1: float, y1: float, max_w: int, max_h: int
) -> RedactionBox | None:
    left = max(0, min(max_w - 1, int(round(x0))))
    top = max(0, min(max_h - 1, int(round(y0))))
    right = max(left + 1, min(max_w, int(round(x1))))
    bottom = max(top + 1, min(max_h, int(round(y1))))
    width = right - left
    height = bottom - top
    if width < 1 or height < 1:
        return None
    return RedactionBox(x=left, y=top, width=width, height=height)


def detect_ocr_lines(image: Image.Image) -> list[RecognizedLine]:
    engine = _get_ocr()
    rgb = np.array(image.convert("RGB"))
    results, _ = engine(rgb)
    if not results:
        return []

    max_w, max_h = image.size
    lines: list[RecognizedLine] = []
    for entry in results:
        polygon, text, confidence = entry
        cleaned = str(text or "").strip()
        if not cleaned or float(confidence) < settings.ocr_min_confidence:
            continue
        xs = [point[0] for point in polygon]
        ys = [point[1] for point in polygon]
        box = _clamp_box(min(xs), min(ys), max(xs), max(ys), max_w, max_h)
        if box is not None:
            lines.append(RecognizedLine(text=cleaned, box=box))
    return lines
