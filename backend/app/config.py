from typing import Optional, List
from pydantic import BaseSettings


class Settings(BaseSettings):
    # App
    APP_NAME: str = "Nemotron Studio"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    
    # Security
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./nemotron_studio.db"
    
    # Nemotron API
    NEMOTRON_API_KEY: Optional[str] = None
    NEMOTRON_API_URL: str = "https://integrate.api.nvidia.com/v1/chat/completions"
    NEMOTRON_MODEL: str = "nvidia/nemotron-3-ultra-550b-a55b:free"
    
    # Rate Limiting
    GLOBAL_RPM_LIMIT: int = 20
    
    # OpenCode
    OPENCODE_WORKSPACE: str = "/data/data/com.termux/files/home"
    
    # CORS
    CORS_ORIGINS: List[str] = ["*"]
    
    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()