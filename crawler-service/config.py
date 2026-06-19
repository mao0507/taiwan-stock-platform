from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    # 資料庫
    database_url: str = Field(..., env="DATABASE_URL")

    # Redis
    redis_url: str = Field("redis://localhost:6379", env="REDIS_URL")

    # 爬蟲設定
    retry_count: int = Field(3, env="RETRY_COUNT")
    retry_delay_seconds: int = Field(300, env="RETRY_DELAY")
    request_delay_min: float = Field(1.0, env="REQUEST_DELAY_MIN")
    request_delay_max: float = Field(3.0, env="REQUEST_DELAY_MAX")

    # 日誌
    log_level: str = Field("INFO", env="LOG_LEVEL")

    # 告警
    alert_email: str | None = Field(None, env="ALERT_EMAIL")
    slack_webhook_url: str | None = Field(None, env="SLACK_WEBHOOK_URL")
    alert_fail_threshold: int = Field(3, env="ALERT_FAIL_THRESHOLD")

    model_config = {"env_file": ".env", "case_sensitive": False}


settings = Settings()
