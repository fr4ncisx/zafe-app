import zxingcpp
from PIL import Image

from app.schemas import RedactionBox


def detect_barcode_boxes(image: Image.Image) -> list[RedactionBox]:
    found = zxingcpp.read_barcodes(image)
    if not found:
        return []

    max_w, max_h = image.size
    boxes: list[RedactionBox] = []
    for item in found:
        pos = item.position
        xs = [pos.top_left.x, pos.top_right.x, pos.bottom_right.x, pos.bottom_left.x]
        ys = [pos.top_left.y, pos.top_right.y, pos.bottom_right.y, pos.bottom_left.y]
        left = max(0, min(max_w - 1, int(min(xs))))
        top = max(0, min(max_h - 1, int(min(ys))))
        right = max(left + 1, min(max_w, int(max(xs))))
        bottom = max(top + 1, min(max_h, int(max(ys))))
        boxes.append(RedactionBox(x=left, y=top, width=right - left, height=bottom - top))
    return boxes
