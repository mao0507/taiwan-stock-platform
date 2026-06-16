---
name: C-04-crawler-data-pipeline
description: 建立爬蟲資料處理 Pipeline，包含 DataCleaner（型別轉換/民國年/千分位）、DataValidator（數值合理性驗證）、DataWriter（bulk_upsert）、RedisPublisher（通知 API 清快取）。需在 C-02、C-03 完成後執行。
---

# C-04｜資料處理 Pipeline

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-02 完成（db/repository.py）
- C-03 完成（BaseCrawler）

## 輸出
- `pipeline/cleaner.py` — 資料清洗
- `pipeline/validator.py` — 資料驗證
- `pipeline/writer.py` — 寫入 DB
- `pipeline/redis_publisher.py` — 通知 API 清快取

---

## 執行步驟

### Step 1｜pipeline/cleaner.py

```python
# pipeline/cleaner.py
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation


class DataCleaner:
    """
    台股盤後資料清洗工具
    處理 TWSE/TPEX API 回傳的特殊格式
    """

    @staticmethod
    def remove_commas(value: str) -> str:
        """移除千分位逗號：'45,213' → '45213'"""
        if not isinstance(value, str):
            return str(value)
        return value.replace(",", "")

    @staticmethod
    def parse_numeric(value: str | None) -> Decimal | None:
        """
        解析數值，處理特殊符號
        '--', '-', 'X', '', None → None
        '45213' → Decimal('45213')
        """
        if value is None:
            return None
        cleaned = DataCleaner.remove_commas(str(value).strip())
        if cleaned in ("--", "-", "X", "", "N/A", "―"):
            return None
        try:
            return Decimal(cleaned)
        except InvalidOperation:
            return None

    @staticmethod
    def parse_change(value: str | None) -> Decimal | None:
        """
        解析漲跌：'+10.50' → Decimal('10.50')
                   '-3.20'  → Decimal('-3.20')
                   '0.00'   → Decimal('0.00')
        """
        if value is None:
            return None
        cleaned = DataCleaner.remove_commas(str(value).strip())
        if cleaned in ("--", "-", "X", "", "0"):
            return Decimal("0")
        # 移除正號但保留負號
        cleaned = cleaned.lstrip("+")
        try:
            return Decimal(cleaned)
        except InvalidOperation:
            return None

    @staticmethod
    def parse_tw_date(value: str) -> date | None:
        """
        民國年轉西元年
        '113/01/15' → date(2025, 1, 15)
        '1130115'   → date(2025, 1, 15)
        """
        if not value:
            return None
        value = str(value).strip()

        # 格式：113/01/15
        m = re.match(r"^(\d{2,3})[/\-.](\d{1,2})[/\-.](\d{1,2})$", value)
        if m:
            year = int(m.group(1)) + 1911
            month = int(m.group(2))
            day = int(m.group(3))
            try:
                return date(year, month, day)
            except ValueError:
                return None

        # 格式：1130115（7碼）
        m = re.match(r"^(\d{3})(\d{2})(\d{2})$", value)
        if m:
            year = int(m.group(1)) + 1911
            month = int(m.group(2))
            day = int(m.group(3))
            try:
                return date(year, month, day)
            except ValueError:
                return None

        return None

    @staticmethod
    def parse_ad_date(value: str) -> date | None:
        """
        西元年日期解析
        '20250115', '2025/01/15', '2025-01-15' → date(2025, 1, 15)
        """
        if not value:
            return None
        value = str(value).strip()

        # 格式：20250115
        m = re.match(r"^(\d{4})(\d{2})(\d{2})$", value)
        if m:
            try:
                return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            except ValueError:
                return None

        # 格式：2025/01/15 或 2025-01-15
        m = re.match(r"^(\d{4})[/\-](\d{1,2})[/\-](\d{1,2})$", value)
        if m:
            try:
                return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            except ValueError:
                return None

        return None

    @staticmethod
    def normalize_stock_id(value: str) -> str:
        """
        標準化股票代號
        ' 2330 ' → '2330'
        """
        return str(value).strip()

    @staticmethod
    def parse_volume_in_thousand(value: str | None) -> int | None:
        """
        TWSE 成交量單位為「千股」，需乘以 1000
        '45,213' → 45213000
        """
        n = DataCleaner.parse_numeric(value)
        if n is None:
            return None
        return int(n * 1000)
```

---

### Step 2｜pipeline/validator.py

```python
# pipeline/validator.py
from decimal import Decimal
from loguru import logger


class DataValidator:
    """
    資料驗證器
    驗證失敗記錄 WARNING，不中斷整批資料
    """

    @staticmethod
    def validate_quote(data: dict, stock_id: str = "") -> bool:
        """
        驗證 K 線資料合理性
        high >= low, high >= open/close, volume > 0
        """
        prefix = f"[Quote {stock_id}]"
        try:
            high = Decimal(str(data.get("high", 0)))
            low = Decimal(str(data.get("low", 0)))
            open_ = Decimal(str(data.get("open", 0)))
            close = Decimal(str(data.get("close", 0)))
            volume = int(data.get("volume", 0))

            if high < low:
                logger.warning(f"{prefix} high({high}) < low({low})")
                return False
            if high < open_ or high < close:
                logger.warning(f"{prefix} high({high}) < open({open_}) or close({close})")
                return False
            if low > open_ or low > close:
                logger.warning(f"{prefix} low({low}) > open({open_}) or close({close})")
                return False
            if volume <= 0:
                logger.warning(f"{prefix} volume({volume}) <= 0")
                return False
            return True
        except Exception as e:
            logger.warning(f"{prefix} Validation error: {e}")
            return False

    @staticmethod
    def validate_institutional(data: dict, stock_id: str = "") -> bool:
        """
        驗證法人資料
        net = buy - sell
        """
        prefix = f"[Inst {stock_id}]"
        try:
            for prefix_key in ("foreign", "trust", "dealer"):
                buy = Decimal(str(data.get(f"{prefix_key}_buy", 0)))
                sell = Decimal(str(data.get(f"{prefix_key}_sell", 0)))
                net = Decimal(str(data.get(f"{prefix_key}_net", 0)))
                expected_net = buy - sell
                tolerance = Decimal("100")  # 允許小誤差（四捨五入）
                if abs(expected_net - net) > tolerance:
                    logger.warning(
                        f"{prefix} {prefix_key} net mismatch: "
                        f"buy({buy}) - sell({sell}) = {expected_net}, got {net}"
                    )
            return True  # 法人資料驗證失敗只警告，不拒絕
        except Exception as e:
            logger.warning(f"{prefix} Validation error: {e}")
            return True  # 保守策略：驗證出錯仍寫入

    @staticmethod
    def validate_date_not_future(d: object) -> bool:
        """驗證日期不是未來"""
        from datetime import date as Date
        if not isinstance(d, Date):
            return False
        today = Date.today()
        if d > today:
            logger.warning(f"Date {d} is in the future (today: {today})")
            return False
        return True

    @staticmethod
    def validate_price_positive(price: Decimal | None, label: str = "") -> bool:
        """驗證價格為正數"""
        if price is None or price <= 0:
            logger.warning(f"Invalid price {price} [{label}]")
            return False
        return True
```

---

### Step 3｜pipeline/writer.py

```python
# pipeline/writer.py
from loguru import logger
from db.connection import get_session
from db.models import (
    DailyQuoteModel,
    MarketIndexModel,
    InstitutionalTradingModel,
    MarginTradingModel,
    SectorPerformanceModel,
    StockModel,
)
from db.repository import bulk_upsert


class DataWriter:
    """統一資料寫入接口"""

    @staticmethod
    async def write_daily_quotes(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                DailyQuoteModel,
                records,
                conflict_keys=["stock_id", "date"],
            )
        logger.debug(f"[Writer] daily_quotes: {count} records upserted")
        return count

    @staticmethod
    async def write_market_index(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                MarketIndexModel,
                records,
                conflict_keys=["date"],
            )
        logger.debug(f"[Writer] market_index: {count} records upserted")
        return count

    @staticmethod
    async def write_institutional(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                InstitutionalTradingModel,
                records,
                conflict_keys=["stock_id", "date"],
            )
        logger.debug(f"[Writer] institutional_trading: {count} records upserted")
        return count

    @staticmethod
    async def write_margin(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                MarginTradingModel,
                records,
                conflict_keys=["stock_id", "date"],
            )
        logger.debug(f"[Writer] margin_trading: {count} records upserted")
        return count

    @staticmethod
    async def write_sector(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                SectorPerformanceModel,
                records,
                conflict_keys=["sector_name", "date"],
            )
        logger.debug(f"[Writer] sector_performance: {count} records upserted")
        return count

    @staticmethod
    async def upsert_stocks(records: list[dict]) -> int:
        """新增未知股票（新上市/新上櫃）"""
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session,
                StockModel,
                records,
                conflict_keys=["id"],
            )
        logger.debug(f"[Writer] stocks: {count} records upserted")
        return count
```

---

### Step 4｜pipeline/redis_publisher.py

```python
# pipeline/redis_publisher.py
import json
from datetime import date, datetime

import redis.asyncio as aioredis
from loguru import logger

from config import settings


class RedisPublisher:
    """
    爬蟲完成後通知 Stock API Service 清除對應快取
    Channel: crawler:done:{crawler_name}
    Message: { "crawler": "...", "date": "...", "count": ..., "timestamp": ... }
    """

    def __init__(self) -> None:
        self._redis: aioredis.Redis | None = None

    async def connect(self) -> None:
        self._redis = await aioredis.from_url(
            settings.redis_url,
            encoding="utf-8",
            decode_responses=True,
        )

    async def disconnect(self) -> None:
        if self._redis:
            await self._redis.aclose()

    async def publish_done(
        self,
        crawler_name: str,
        crawl_date: date | None = None,
        count: int = 0,
    ) -> None:
        if not self._redis:
            logger.warning("RedisPublisher not connected, skip publish")
            return

        channel = f"crawler:done:{crawler_name}"
        message = json.dumps({
            "crawler": crawler_name,
            "date": str(crawl_date or date.today()),
            "count": count,
            "timestamp": int(datetime.now().timestamp()),
        })

        try:
            await self._redis.publish(channel, message)
            logger.debug(f"[Redis] Published to {channel}: {message}")
        except Exception as e:
            # Redis 失敗不應影響爬蟲主流程
            logger.warning(f"[Redis] Publish failed: {e}")


# 全域 publisher 實例（由 main.py 初始化）
publisher = RedisPublisher()
```

---

### Step 5｜在 main.py 初始化 Redis Publisher

```python
# main.py（新增 publisher 初始化）
from pipeline.redis_publisher import publisher

async def main() -> None:
    setup_logger(settings.log_level)
    logger.info("Crawler Service starting...")

    # 初始化 Redis Publisher
    await publisher.connect()
    logger.info("Redis Publisher connected")

    scheduler = await start_scheduler()
    # ... 其餘同 C-01
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| `parse_tw_date` | `parse_tw_date("113/01/15")` | `date(2025, 1, 15)` |
| `parse_numeric` | `parse_numeric("--")` | `None` |
| `parse_numeric` | `parse_numeric("45,213")` | `Decimal("45213")` |
| `parse_change` | `parse_change("+10.5")` | `Decimal("10.5")` |
| `validate_quote` | high < low | `False` + warning log |
| `write_daily_quotes` | 寫入 10 筆 | DB 新增 10 筆 |
| `publish_done` | 呼叫後查 Redis | channel 有訊息 |

---

## 注意事項
- `DataValidator` 驗證失敗只 warning，不拋出例外（不中斷整批資料）
- 法人資料允許小誤差（tolerance = 100），因為 TWSE 資料有四捨五入
- `RedisPublisher` 失敗不影響爬蟲主流程（try/except 保護）
- `parse_volume_in_thousand` 用於 TWSE 原始資料（單位為千股）


---