from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MEDIA_GUARD_", extra="ignore")

    token: str = ""
    max_image_bytes: int = 5 * 1024 * 1024
    max_image_dimension: int = 1600
    nsfw_block_threshold: float = 0.55
    nsfw_ambiguous_threshold: float = 0.30
    ocr_min_confidence: float = 0.35


settings = Settings()
