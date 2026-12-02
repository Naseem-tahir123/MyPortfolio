from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Naseem Tahir Portfolio"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    # Required. Read from the environment or backend/.env; there is no default.
    DATABASE_URL: str
    GROQ_API_KEY: str = ""

    class Config:
        env_file = ".env"


# Create a single settings instance to use thoughout the application.
settings = Settings()