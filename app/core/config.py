from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_title: str = "RMR LICITAÇÕES"
    app_env: str = "development"
    database_url: str = "postgresql://postgres:senha@localhost:5432/licitacoes_db"
    pncp_base_url: str = "https://pncp.gov.br/api/consulta/v1"
    gemini_api_key: str = ""
    openai_api_key: str = ""
    allowed_origins: List[str] = ["http://localhost:4321", "http://localhost:3000", "http://localhost:8000"]

    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False)


@lru_cache
def get_settings() -> Settings:
    return Settings()
