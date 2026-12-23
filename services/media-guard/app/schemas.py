from typing import Literal

from pydantic import BaseModel, Field


class RedactionBox(BaseModel):
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(ge=1)
    height: int = Field(ge=1)


class RecognizedLine(BaseModel):
    text: str
    box: RedactionBox


class ModerationScore(BaseModel):
    label: str
    score: float = Field(ge=0.0, le=1.0)


class ModerationResult(BaseModel):
    ok: bool
    reason: Literal["nsfw", "unavailable"] | None = None
    ambiguous: bool = False
    scores: list[ModerationScore] = Field(default_factory=list)


class AnalyzeResponse(BaseModel):
    moderation: ModerationResult
    lines: list[RecognizedLine] = Field(default_factory=list)
    boxes: list[RedactionBox] = Field(default_factory=list)
    width: int = Field(ge=1)
    height: int = Field(ge=1)
    elapsed_ms: int = Field(ge=0)


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: Literal["media-guard"]
    version: str
