import os
import tempfile
from functools import lru_cache

from app.config import settings
from app.schemas import ModerationResult, ModerationScore

UNSAFE_LABELS = frozenset(
    {
        "FEMALE_GENITALIA_EXPOSED",
        "MALE_GENITALIA_EXPOSED",
        "FEMALE_BREAST_EXPOSED",
        "ANUS_EXPOSED",
        "BUTTOCKS_EXPOSED",
    }
)


@lru_cache(maxsize=1)
def _get_detector():
    from nudenet import NudeDetector

    return NudeDetector()


def moderate_image(image_bytes: bytes) -> ModerationResult:
    temp_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as handle:
            handle.write(image_bytes)
            temp_path = handle.name

        detector = _get_detector()
        raw_detections = detector.detect(temp_path) or []
        scores: list[ModerationScore] = []
        max_unsafe = 0.0

        for item in raw_detections:
            label = str(item.get("class", ""))
            score = float(item.get("score", 0.0))
            if label in UNSAFE_LABELS:
                scores.append(ModerationScore(label=label, score=min(1.0, max(0.0, score))))
                if score > max_unsafe:
                    max_unsafe = score

        if max_unsafe >= settings.nsfw_block_threshold:
            return ModerationResult(ok=False, reason="nsfw", ambiguous=False, scores=scores)

        return ModerationResult(
            ok=True,
            reason=None,
            ambiguous=max_unsafe >= settings.nsfw_ambiguous_threshold,
            scores=scores,
        )
    except Exception:
        return ModerationResult(ok=False, reason="unavailable", ambiguous=False, scores=[])
    finally:
        if temp_path and os.path.exists(temp_path):
            try:
                os.unlink(temp_path)
            except OSError:
                pass
