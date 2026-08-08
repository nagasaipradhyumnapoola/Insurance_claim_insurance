from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent          # backend/
DATA_DIR = BASE_DIR.parent / "data"
UPLOAD_DIR = DATA_DIR / "uploads"


class Settings(BaseSettings):
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    gemini_vision_model: str = "gemini-2.0-flash"
    database_url: str = "sqlite:///./dinai.db"
    force_mock_ai: int = 0
    secret_key: str = "dinai-dev-secret-change-in-production"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def use_live_ai(self) -> bool:
        """Live Gemini only when a key exists and mock mode is not forced."""
        return bool(self.gemini_api_key) and self.force_mock_ai == 0


settings = Settings()
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
