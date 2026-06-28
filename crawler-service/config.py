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

    # 分點爬蟲：要追蹤的股票代號（逗號分隔）。BSR 逐檔查詢且有驗證碼，預設約 0050 成份股。
    broker_watch_stocks: str = Field(
        "2330,2317,2454,2308,2382,2412,2881,2882,2891,2886,"
        "2884,2885,2892,2890,1216,1303,1301,1326,2002,2207,"
        "2603,2609,2615,3008,3034,3037,3045,3711,2379,2357,"
        "2409,2474,3231,4938,2327,2345,2376,6505,5871,2880,"
        "2883,2887,1101,1102,2105,9910,2912,2801,2356,3661",
        env="BROKER_WATCH_STOCKS",
    )

    @property
    def broker_watch_list(self) -> list[str]:
        return [s.strip() for s in self.broker_watch_stocks.split(",") if s.strip()]

    # 內部 HTTP 服務（分點即時爬取）。stock-api 查無資料時呼叫。
    internal_port: int = Field(8081, env="INTERNAL_PORT")
    internal_key: str = Field("change-me-internal-key", env="INTERNAL_KEY")

    # FinMind 歷史基本面 API token（可空，提高流量額度）
    finmind_token: str = Field("", env="FINMIND_TOKEN")

    # 告警
    alert_email: str | None = Field(None, env="ALERT_EMAIL")
    slack_webhook_url: str | None = Field(None, env="SLACK_WEBHOOK_URL")
    alert_fail_threshold: int = Field(3, env="ALERT_FAIL_THRESHOLD")

    model_config = {"env_file": ".env", "case_sensitive": False}


settings = Settings()
