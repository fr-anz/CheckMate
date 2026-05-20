from pydantic_settings import BaseSettings
from typing import Optional
import os
from dotenv import load_dotenv

load_dotenv()

class Settings(BaseSettings):
    PROJECT_NAME: str = "CheckMate"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Database
    SQLITE_URL: str = "sqlite:///./checkmate.db"
    
    # JWT
    SECRET_KEY: str = os.getenv("SECRET_KEY", "your-secret-key-here")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # Azure OpenAI
    AZURE_OPENAI_KEY: Optional[str] = os.getenv("AZURE_OPENAI_KEY")
    AZURE_OPENAI_ENDPOINT: Optional[str] = os.getenv("AZURE_OPENAI_ENDPOINT", "https://checkmateai.openai.azure.com")
    AZURE_OPENAI_DEPLOYMENT: str = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4")
    AZURE_OPENAI_VERSION: str = "2025-01-01-preview"
    
    # Azure Computer Vision
    AZURE_VISION_KEY: Optional[str] = os.getenv("AZURE_VISION_KEY")
    AZURE_VISION_ENDPOINT: Optional[str] = os.getenv("AZURE_VISION_ENDPOINT")
    
    # Google Search
    GOOGLE_SEARCH_ENGINE_API_KEY: Optional[str] = os.getenv("GOOGLE_SEARCH_ENGINE_API_KEY")
    GOOGLE_SEARCH_ENGINE_ID: Optional[str] = os.getenv("GOOGLE_SEARCH_ENGINE_ID")
    
    # Scalability settings
    ENABLE_CACHE: bool = True
    CACHE_TTL_HOURS: int = 24
    RATE_LIMIT_PER_MINUTE: int = 10
    MAX_CONTENT_LENGTH: int = 2000
    MAX_IMAGES_PER_REQUEST: int = 5

    class Config:
        case_sensitive = True

settings = Settings()