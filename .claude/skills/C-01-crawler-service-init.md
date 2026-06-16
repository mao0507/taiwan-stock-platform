---
name: C-01-crawler-service-init
description: 使用 Python + uv 初始化爬蟲服務專案骨架。當需要建立 crawler-service、設定 pyproject.toml 依賴、建立目錄結構、設定 .env、建立 Dockerfile 時使用此 skill。確保 uv run python main.py 可正常啟動。
---

# C-01｜Crawler Service 專案初始化

## 角色
後端工程師 C — Crawler Service

## 輸入
- 無（獨立服務）

## 輸出
- 可運行的 Python 3.12 爬蟲專案骨架
- `uv run python main.py` 可正常啟動

---

## 執行步驟

### Step 1｜初始化專案
```bash
uv init crawler-service
cd crawler-service
uv python pin 3.12
```

---

### Step 2｜pyproject.toml

```toml
[project]
name = "crawler-service"
version = "0.1.0"
description = "台股盤後資料爬蟲服務"
requires-python = ">=3.12"

dependencies = [
  # HTTP 客戶端
  "httpx[http2]>=0.27",
  # 排程
  "apscheduler>=3.10",
  # 資料庫 ORM
  "sqlalchemy[asyncio]>=2.0",
  "asyncpg>=0.29",
  "psycopg2-binary>=2.9",
  # 資料驗證
  "pydantic>=2.0",
  "pydantic-settings>=2.0",
  # 日誌
  "loguru>=0.7",
  # Redis
  "redis[asyncio]>=5.0",
  # 重試機制
  "tenacity>=8.0",
  # RSS 解析
  "feedparser>=6.0",
  # HTML 解析
  "beautifulsoup4>=4.12",
  "lxml>=5.0",
  # 進度條（回填腳本用）
  "tqdm>=4.66",
]

[dependency-groups]
dev = [
  "pytest>=8.0",
  "pytest-asyncio>=0.23",
  "ruff>=0.4",
]

[tool.ruff]
line-length = 100
target-version = "py312"

[tool.pytest.ini_options]
asyncio_mode = "auto"
```

---

### Step 3｜建立目錄結構

```bash
mkdir -p crawlers/base
mkdir -p crawlers/quote
mkdir -p crawlers/news
mkdir -p pipeline
mkdir -p scheduler
mkdir -p monitor
mkdir -p db
mkdir -p scripts
touch crawlers/__init__.py
touch crawlers/base/__init__.py
touch crawlers/quote/__init__.py
touch crawlers/news/__init__.py
touch pipeline/__init__.py
touch scheduler/__init__.py
touch monitor/__init__.py
touch db/__init__.py
```

完整結構：
```
crawler-service/
├── crawlers/
│   ├── base/
│   │   ├── __init__.py
│   │   ├── http_client.py
│   │   ├── base_crawler.py
│   │   └── base_news_crawler.py
│   ├── quote/
│   │   ├── twse_daily.py
│   │   ├── tpex_daily.py
│   │   ├── market_index.py
│   │   ├── institutional_twse.py
│   │   ├── institutional_tpex.py
│   │   ├── margin_twse.py
│   │   ├── margin_tpex.py
│   │   └── sector.py
│   └── news/
│       ├── mops.py
│       ├── cnyes.py
│       ├── yahoo.py
│       ├── moneydj.py
│       └── twse_announcement.py
├── pipeline/
│   ├── cleaner.py
│   ├── validator.py
│   ├── writer.py
│   └── redis_publisher.py
├── scheduler/
│   └── jobs.py
├── monitor/
│   ├── logger.py
│   └── alert.py
├── db/
│   ├── connection.py
│   ├── models.py
│   └── repository.py
├── scripts/
│   ├── backfill.py
│   └── backfill_history.py
├── config.py
├── main.py
└── Dockerfile
```

---

### Step 4｜config.py（設定管理）

```python
# config.py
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
```

---

### Step 5｜.env.example

```
# Database（stocks DB）
DATABASE_URL=postgresql+asyncpg://stocks_user:stocks_pass@localhost:5432/stocks_db

# Redis
REDIS_URL=redis://localhost:6379

# 爬蟲設定
RETRY_COUNT=3
RETRY_DELAY=300
REQUEST_DELAY_MIN=1.0
REQUEST_DELAY_MAX=3.0

# 日誌
LOG_LEVEL=INFO

# 告警（可選）
ALERT_EMAIL=admin@yourdomain.com
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
ALERT_FAIL_THRESHOLD=3
```

---

### Step 6｜main.py（啟動進入點）

```python
# main.py
import asyncio
import signal
from loguru import logger
from config import settings
from monitor.logger import setup_logger
from scheduler.jobs import start_scheduler


async def main() -> None:
    setup_logger(settings.log_level)
    logger.info("Crawler Service starting...")

    scheduler = await start_scheduler()

    # 等待中斷訊號
    loop = asyncio.get_event_loop()
    stop_event = asyncio.Event()

    def _shutdown(sig: signal.Signals) -> None:
        logger.info(f"Received signal {sig.name}, shutting down...")
        scheduler.shutdown(wait=False)
        stop_event.set()

    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, _shutdown, sig)

    logger.info("Crawler Service running. Press Ctrl+C to stop.")
    await stop_event.wait()
    logger.info("Crawler Service stopped.")


if __name__ == "__main__":
    asyncio.run(main())
```

---

### Step 7｜Dockerfile

```dockerfile
FROM python:3.12-slim

# 安裝系統依賴
RUN apt-get update && apt-get install -y \
    gcc \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# 安裝 uv
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

# 設定工作目錄
WORKDIR /app

# 複製依賴設定
COPY pyproject.toml uv.lock* ./

# 安裝依賴（不安裝 dev 依賴）
RUN uv sync --frozen --no-dev

# 複製原始碼
COPY . .

# 非 root user 執行
RUN useradd -m -u 1000 crawler
USER crawler

# 啟動爬蟲服務
CMD ["uv", "run", "python", "main.py"]
```

---

## 驗收檢查

| 項目 | 指令 | 預期結果 |
|------|------|---------|
| 依賴安裝 | `uv sync` | 無錯誤 |
| 服務啟動 | `uv run python main.py` | 顯示 `Crawler Service running` |
| Lint | `uv run ruff check .` | 無錯誤 |
| 目錄結構 | `find . -name "*.py" -not -path "./.venv/*"` | 顯示所有 Python 檔案 |

---

## 注意事項
- `DATABASE_URL` 使用 `postgresql+asyncpg://` 前綴（SQLAlchemy async 用）
- `uv sync --frozen` 確保 CI/CD 與本地環境依賴完全一致
- 所有爬蟲使用 async，main.py 以 `asyncio.run()` 啟動
- 此 Agent 完成後，C-02 ~ C-10 才能開始


---