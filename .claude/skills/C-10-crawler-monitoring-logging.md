---
name: C-10-crawler-monitoring-logging
description: 建立爬蟲服務的監控與日誌系統，包含 loguru 結構化日誌設定（輪替/保留）、失敗告警機制（連續失敗 N 次觸發 Email/Slack）。需在 C-01 完成後執行，可與其他 Agent 並行。
---

# C-10｜監控與日誌

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-01 完成（專案骨架、config.py）

## 輸出
- `monitor/logger.py` — loguru 結構化日誌
- `monitor/alert.py` — 失敗告警（Email + Slack）

---

## 執行步驟

### Step 1｜monitor/logger.py

```python
# monitor/logger.py
import sys
from pathlib import Path
from loguru import logger


def setup_logger(level: str = "INFO") -> None:
    """
    設定 loguru 結構化日誌

    - 開發環境：彩色輸出到 console
    - 所有環境：寫入 logs/ 目錄（每日輪替，保留 30 天）
    - 等級：DEBUG / INFO / WARNING / ERROR / CRITICAL
    """
    # 移除預設 handler
    logger.remove()

    # Console handler（彩色格式）
    logger.add(
        sys.stdout,
        level=level,
        format=(
            "<green>{time:YYYY-MM-DD HH:mm:ss}</green> | "
            "<level>{level: <8}</level> | "
            "<cyan>{name}</cyan>:<cyan>{line}</cyan> | "
            "<level>{message}</level>"
        ),
        colorize=True,
        enqueue=True,          # 非同步寫入，不阻塞主線程
    )

    # File handler（JSON 格式，便於 log 分析）
    log_dir = Path("logs")
    log_dir.mkdir(exist_ok=True)

    logger.add(
        log_dir / "crawler_{time:YYYY-MM-DD}.log",
        level=level,
        format=(
            "{time:YYYY-MM-DD HH:mm:ss.SSS} | "
            "{level: <8} | "
            "{name}:{line} | "
            "{message}"
        ),
        rotation="00:00",      # 每日午夜輪替
        retention="30 days",   # 保留 30 天
        compression="gz",      # 壓縮舊 log
        encoding="utf-8",
        enqueue=True,
    )

    # 錯誤專用 log（只記錄 ERROR 以上）
    logger.add(
        log_dir / "error_{time:YYYY-MM-DD}.log",
        level="ERROR",
        rotation="00:00",
        retention="90 days",   # 錯誤 log 保留更久
        compression="gz",
        encoding="utf-8",
        enqueue=True,
    )

    logger.info(f"Logger initialized [level={level}]")


def get_crawler_logger(crawler_name: str):
    """
    取得帶有爬蟲名稱 context 的 logger
    使用方式：
        log = get_crawler_logger("TWSEDailyQuoteCrawler")
        log.info("Starting...")
    """
    return logger.bind(crawler=crawler_name)
```

---

### Step 2｜monitor/alert.py

```python
# monitor/alert.py
import asyncio
import smtplib
from collections import defaultdict
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime

import httpx
from loguru import logger

from config import settings


class AlertManager:
    """
    爬蟲失敗告警管理器

    策略：
    - 記錄每個爬蟲的連續失敗次數
    - 達到閾值時觸發告警（Email + Slack）
    - 成功後重置計數器
    """

    def __init__(self) -> None:
        self._fail_counts: dict[str, int] = defaultdict(int)
        self._threshold = settings.alert_fail_threshold
        self._alerted: set[str] = set()  # 已告警（避免重複告警）

    def record_success(self, crawler_name: str) -> None:
        """爬蟲成功，重置計數器"""
        if crawler_name in self._fail_counts:
            del self._fail_counts[crawler_name]
        self._alerted.discard(crawler_name)

    async def record_failure(self, crawler_name: str, error: str) -> None:
        """爬蟲失敗，累加計數，達閾值觸發告警"""
        self._fail_counts[crawler_name] += 1
        count = self._fail_counts[crawler_name]

        logger.warning(
            f"[AlertManager] {crawler_name} failed "
            f"({count}/{self._threshold}): {error}"
        )

        if count >= self._threshold and crawler_name not in self._alerted:
            self._alerted.add(crawler_name)
            await self._trigger_alert(crawler_name, count, error)

    async def _trigger_alert(
        self,
        crawler_name: str,
        fail_count: int,
        last_error: str,
    ) -> None:
        """觸發告警（Email + Slack）"""
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        subject = f"⚠️ 爬蟲告警：{crawler_name} 連續失敗 {fail_count} 次"
        body = (
            f"爬蟲名稱：{crawler_name}\n"
            f"失敗次數：{fail_count} 次（閾值：{self._threshold}）\n"
            f"最後錯誤：{last_error}\n"
            f"時間：{now}\n\n"
            f"請檢查 crawler_logs 表或服務日誌。"
        )

        logger.critical(f"[ALERT] {subject}")

        # 並行發送 Email 和 Slack
        tasks = []
        if settings.alert_email:
            tasks.append(self._send_email(subject, body))
        if settings.slack_webhook_url:
            tasks.append(self._send_slack(subject, body))

        if tasks:
            results = await asyncio.gather(*tasks, return_exceptions=True)
            for result in results:
                if isinstance(result, Exception):
                    logger.error(f"[AlertManager] Alert send failed: {result}")

    async def _send_email(self, subject: str, body: str) -> None:
        """發送 Email 告警（使用 SMTP）"""
        if not settings.alert_email:
            return

        try:
            msg = MIMEMultipart()
            msg["From"] = settings.alert_email
            msg["To"] = settings.alert_email
            msg["Subject"] = subject
            msg.attach(MIMEText(body, "plain", "utf-8"))

            # 使用 asyncio.to_thread 避免阻塞
            def _send():
                with smtplib.SMTP("localhost", 25) as smtp:
                    smtp.send_message(msg)

            await asyncio.to_thread(_send)
            logger.info(f"[AlertManager] Email sent to {settings.alert_email}")
        except Exception as e:
            logger.error(f"[AlertManager] Email failed: {e}")

    async def _send_slack(self, subject: str, body: str) -> None:
        """發送 Slack Webhook 告警"""
        if not settings.slack_webhook_url:
            return

        payload = {
            "text": f"*{subject}*\n```{body}```",
        }

        try:
            async with httpx.AsyncClient(timeout=10) as client:
                response = await client.post(settings.slack_webhook_url, json=payload)
                response.raise_for_status()
            logger.info("[AlertManager] Slack notification sent")
        except Exception as e:
            logger.error(f"[AlertManager] Slack failed: {e}")

    def get_status(self) -> dict:
        """取得所有爬蟲的告警狀態（供 Admin API 查詢）"""
        return {
            "fail_counts": dict(self._fail_counts),
            "alerted": list(self._alerted),
            "threshold": self._threshold,
        }


# 全域 AlertManager 實例
alert_manager = AlertManager()
```

---

### Step 3｜整合 AlertManager 至 BaseCrawler

更新 `crawlers/base/base_crawler.py` 的 `run()` 方法：

```python
# 在 crawlers/base/base_crawler.py 的 run() 中加入
from monitor.alert import alert_manager

async def run(self) -> None:
    start_time = time.monotonic()
    logger.info(f"[{self.crawler_name}] Starting...")

    try:
        count = await self._run_with_retry()
        duration_ms = int((time.monotonic() - start_time) * 1000)

        async with get_session() as session:
            await write_crawler_log(
                session,
                crawler_name=self.crawler_name,
                status="success",
                records_count=count,
                duration_ms=duration_ms,
            )

        # 成功：重置告警計數器
        alert_manager.record_success(self.crawler_name)
        logger.success(f"[{self.crawler_name}] Done. {count} records in {duration_ms}ms")

    except Exception as e:
        duration_ms = int((time.monotonic() - start_time) * 1000)
        logger.error(f"[{self.crawler_name}] Failed: {e}")

        async with get_session() as session:
            await write_crawler_log(
                session,
                crawler_name=self.crawler_name,
                status="failed",
                error_message=str(e)[:1000],
                duration_ms=duration_ms,
            )

        # 失敗：累加告警計數
        await alert_manager.record_failure(self.crawler_name, str(e))
        raise
```

---

## Log 格式範例

### Console 輸出（彩色）
```
2025-01-15 14:40:23 | INFO     | crawlers.quote.twse_daily:88 | [TWSEDailyQuoteCrawler] Starting...
2025-01-15 14:41:05 | SUCCESS  | crawlers.base.base_crawler:45 | [TWSEDailyQuoteCrawler] Done. 956 records in 41823ms
2025-01-15 15:30:12 | WARNING  | monitor.alert:62 | [AlertManager] MOPSNewsCrawler failed (1/3): Connection timeout
2025-01-15 15:45:12 | CRITICAL | monitor.alert:78 | [ALERT] ⚠️ 爬蟲告警：MOPSNewsCrawler 連續失敗 3 次
```

### 告警訊息範例
```
爬蟲名稱：MOPSNewsCrawler
失敗次數：3 次（閾值：3）
最後錯誤：HTTPStatusError: 503 Service Unavailable
時間：2025-01-15 15:45:12

請檢查 crawler_logs 表或服務日誌。
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Log 啟動 | `uv run python main.py` | console 顯示彩色 log |
| 日誌檔案 | 查看 `logs/` 目錄 | 建立當日 log 檔案 |
| 輪替 | 等待午夜 or mock | 新 log 檔建立，舊的壓縮 |
| 失敗計數 | `alert_manager.record_failure()` 3 次 | 第 3 次觸發告警 |
| 成功重置 | 失敗後呼叫 `record_success()` | 計數器歸零 |
| Slack 告警 | 設定 SLACK_WEBHOOK_URL | Slack 收到訊息 |

---

## 爬蟲服務完成後總覽（C-10 完成）

| 類別 | 模組 | 說明 |
|------|------|------|
| 基礎 | C-01 ~ C-03 | 專案、DB、BaseCrawler |
| Pipeline | C-04 ~ C-05 | 清洗、驗證、寫入、新聞工具 |
| 行情爬蟲 | C-06 | 8 支（TWSE/TPEX 行情、法人、融資券、類股）|
| 新聞爬蟲 | C-07 | 5 支（MOPS、鉅亨、Yahoo、MoneyDJ、證交所）|
| 排程 | C-08 | 15 個 cron job |
| 補爬 | C-09 | CLI 工具 + 歷史回填腳本 |
| 監控 | C-10 | loguru 日誌 + 告警機制 |

---

## 注意事項
- `enqueue=True` 讓 loguru 非同步寫入，不阻塞爬蟲主線程
- SMTP 告警需要 mail server（簡單設定可用 `localhost:25` 或 Gmail SMTP）
- Slack 告警更即時，建議作為主要告警管道
- `_alerted` set 避免同一爬蟲在修復前重複告警（只告警一次）


---

## 統計總覽

| 服務 | Agent 數 | 說明 |
|------|---------|------|
| 後端 A（Stock API） | 11 個 | A-01 ~ A-11，共 17 支 API |
| 後端 B（Auth Service） | 8 個 | B-01 ~ B-08，共 14 支 API |
| 後端 C（Crawler Service） | 10 個 | C-01 ~ C-10，8 支行情爬蟲 + 5 支新聞爬蟲 |
| **合計** | **29 個** | |