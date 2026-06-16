---
name: C-02-crawler-db-connection
description: 建立爬蟲服務的資料庫連線層，包含 SQLAlchemy async engine、session factory、所有 ORM Model、通用 bulk_upsert 方法。當需要連接 TimescaleDB、建立 stocks/daily_quotes/market_index 等 Model 時使用此 skill。需在 C-01 完成後執行。
---

# C-02｜資料庫連線層

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-01 完成（專案骨架、config.py）
- stocks DB Schema 設計

## 輸出
- `db/connection.py` — async engine + session
- `db/models.py` — 所有 SQLAlchemy Model
- `db/repository.py` — 通用 bulk_upsert

---

## 執行步驟

### Step 1｜db/connection.py

```python
# db/connection.py
from contextlib import asynccontextmanager
from typing import AsyncIterator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from config import settings

# 建立 async engine
engine = create_async_engine(
    settings.database_url,
    pool_pre_ping=True,      # 每次取得連線前 ping 確認存活
    pool_size=5,
    max_overflow=10,
    echo=False,              # True 可開啟 SQL log（開發用）
)

# Session factory
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,  # commit 後不自動過期（避免 lazy load 問題）
)


@asynccontextmanager
async def get_session() -> AsyncIterator[AsyncSession]:
    """提供 async session 的 context manager"""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def test_connection() -> bool:
    """測試 DB 連線是否正常"""
    from sqlalchemy import text
    try:
        async with get_session() as session:
            await session.execute(text("SELECT 1"))
        return True
    except Exception as e:
        from loguru import logger
        logger.error(f"DB connection failed: {e}")
        return False
```

---

### Step 2｜db/models.py

```python
# db/models.py
import enum
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger, Boolean, Column, Date, DateTime,
    Enum, Integer, Numeric, String, Text, UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.sql import func


class Base(DeclarativeBase):
    pass


# ── Enum 定義 ──

class MarketEnum(str, enum.Enum):
    TWSE = "TWSE"
    TPEX = "TPEX"


class NewsSourceEnum(str, enum.Enum):
    MOPS = "mops"
    CNYES = "cnyes"
    YAHOO = "yahoo"
    MONEYDJ = "moneydj"
    TWSE = "twse"


class NewsCategoryEnum(str, enum.Enum):
    MAJOR = "major_announcement"
    MARKET = "market_news"
    ANALYST = "analyst"
    OFFICIAL = "official"


class CrawlerStatusEnum(str, enum.Enum):
    SUCCESS = "success"
    FAILED = "failed"
    PARTIAL = "partial"


# ── Models ──

class StockModel(Base):
    __tablename__ = "stocks"

    id = Column(String(10), primary_key=True)
    name = Column(String(50), nullable=False)
    market = Column(Enum(MarketEnum), nullable=False)
    sector = Column(String(50), nullable=True)
    listing_date = Column(Date, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class DailyQuoteModel(Base):
    __tablename__ = "daily_quotes"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_daily_quotes_stock_date"),
    )

    date = Column(Date, primary_key=True)
    stock_id = Column(String(10), primary_key=True)
    open = Column(Numeric(12, 2), nullable=False)
    high = Column(Numeric(12, 2), nullable=False)
    low = Column(Numeric(12, 2), nullable=False)
    close = Column(Numeric(12, 2), nullable=False)
    volume = Column(BigInteger, nullable=False)
    value = Column(BigInteger, nullable=False)
    change = Column(Numeric(8, 2), nullable=True)
    change_pct = Column(Numeric(8, 2), nullable=True)
    transaction_count = Column(Integer, nullable=True)


class MarketIndexModel(Base):
    __tablename__ = "market_index"

    date = Column(Date, primary_key=True)
    taiex_close = Column(Numeric(12, 2), nullable=False)
    taiex_change = Column(Numeric(10, 2), nullable=False)
    taiex_change_pct = Column(Numeric(8, 2), nullable=False)
    total_volume = Column(BigInteger, nullable=False)
    total_value = Column(BigInteger, nullable=False)
    up_count = Column(Integer, nullable=False)
    down_count = Column(Integer, nullable=False)
    flat_count = Column(Integer, nullable=False)
    limit_up_count = Column(Integer, nullable=False)
    limit_down_count = Column(Integer, nullable=False)


class InstitutionalTradingModel(Base):
    __tablename__ = "institutional_trading"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_inst_stock_date"),
    )

    date = Column(Date, primary_key=True)
    stock_id = Column(String(10), primary_key=True)
    foreign_buy = Column(BigInteger, nullable=False)
    foreign_sell = Column(BigInteger, nullable=False)
    foreign_net = Column(BigInteger, nullable=False)
    trust_buy = Column(BigInteger, nullable=False)
    trust_sell = Column(BigInteger, nullable=False)
    trust_net = Column(BigInteger, nullable=False)
    dealer_buy = Column(BigInteger, nullable=False)
    dealer_sell = Column(BigInteger, nullable=False)
    dealer_net = Column(BigInteger, nullable=False)
    total_net = Column(BigInteger, nullable=False)


class MarginTradingModel(Base):
    __tablename__ = "margin_trading"
    __table_args__ = (
        UniqueConstraint("stock_id", "date", name="uq_margin_stock_date"),
    )

    date = Column(Date, primary_key=True)
    stock_id = Column(String(10), primary_key=True)
    margin_balance = Column(BigInteger, nullable=False)
    margin_change = Column(BigInteger, nullable=False)
    margin_limit = Column(BigInteger, nullable=False)
    short_balance = Column(BigInteger, nullable=False)
    short_change = Column(BigInteger, nullable=False)
    short_limit = Column(BigInteger, nullable=False)
    offset = Column(BigInteger, nullable=True)


class SectorPerformanceModel(Base):
    __tablename__ = "sector_performance"
    __table_args__ = (
        UniqueConstraint("sector_name", "date", name="uq_sector_date"),
    )

    date = Column(Date, primary_key=True)
    sector_name = Column(String(50), primary_key=True)
    index_value = Column(Numeric(12, 2), nullable=False)
    change = Column(Numeric(10, 2), nullable=False)
    change_pct = Column(Numeric(8, 2), nullable=False)
    volume = Column(BigInteger, nullable=True)
    value = Column(BigInteger, nullable=True)


class NewsModel(Base):
    __tablename__ = "news"

    id = Column(UUID(as_uuid=True), primary_key=True, server_default=func.gen_random_uuid())
    title = Column(String(500), nullable=False)
    summary = Column(Text, nullable=True)
    source = Column(Enum(NewsSourceEnum), nullable=False)
    url = Column(String(1000), unique=True, nullable=False)
    published_at = Column(DateTime(timezone=True), nullable=False)
    crawled_at = Column(DateTime(timezone=True), server_default=func.now())
    category = Column(Enum(NewsCategoryEnum), nullable=False)
    is_mops_permanent = Column(Boolean, default=False, nullable=False)


class NewsStockRelationModel(Base):
    __tablename__ = "news_stock_relations"

    news_id = Column(UUID(as_uuid=True), primary_key=True)
    stock_id = Column(String(10), primary_key=True)


class CrawlerLogModel(Base):
    __tablename__ = "crawler_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    crawler_name = Column(String(100), nullable=False)
    run_at = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(Enum(CrawlerStatusEnum), nullable=False)
    records_count = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)
    duration_ms = Column(Integer, nullable=True)
```

---

### Step 3｜db/repository.py

```python
# db/repository.py
from typing import Any
from loguru import logger
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert


async def bulk_upsert(
    session: AsyncSession,
    table_class: Any,
    records: list[dict],
    conflict_keys: list[str],
    batch_size: int = 500,
) -> int:
    """
    通用 upsert：INSERT ... ON CONFLICT (...) DO UPDATE SET ...
    回傳成功寫入筆數
    """
    if not records:
        return 0

    table = table_class.__table__
    total = 0

    # 批次寫入
    for i in range(0, len(records), batch_size):
        batch = records[i : i + batch_size]

        stmt = insert(table).values(batch)

        # 取得非衝突欄位（排除 conflict_keys）
        update_cols = {
            col.name: stmt.excluded[col.name]
            for col in table.columns
            if col.name not in conflict_keys
        }

        stmt = stmt.on_conflict_do_update(
            index_elements=conflict_keys,
            set_=update_cols,
        )

        result = await session.execute(stmt)
        total += result.rowcount or len(batch)

    return total


async def bulk_insert_ignore(
    session: AsyncSession,
    table_class: Any,
    records: list[dict],
    conflict_key: str = "url",
    batch_size: int = 200,
) -> int:
    """
    新聞去重用：INSERT ... ON CONFLICT DO NOTHING
    """
    if not records:
        return 0

    table = table_class.__table__
    total = 0

    for i in range(0, len(records), batch_size):
        batch = records[i : i + batch_size]
        stmt = insert(table).values(batch).on_conflict_do_nothing(
            index_elements=[conflict_key]
        )
        result = await session.execute(stmt)
        total += result.rowcount or 0

    return total


async def get_existing_urls(
    session: AsyncSession,
    urls: list[str],
) -> set[str]:
    """查詢已存在的 news url（用於去重）"""
    if not urls:
        return set()

    result = await session.execute(
        text("SELECT url FROM news WHERE url = ANY(:urls)"),
        {"urls": urls},
    )
    return {row[0] for row in result.fetchall()}


async def get_all_stock_map(session: AsyncSession) -> dict[str, str]:
    """
    取得所有股票代號 → 名稱的對照表
    用於 StockMentionExtractor
    """
    result = await session.execute(
        text("SELECT id, name FROM stocks WHERE is_active = true")
    )
    return {row[0]: row[1] for row in result.fetchall()}


async def write_crawler_log(
    session: AsyncSession,
    crawler_name: str,
    status: str,
    records_count: int | None = None,
    error_message: str | None = None,
    duration_ms: int | None = None,
) -> None:
    """寫入爬蟲執行 log"""
    await session.execute(
        text("""
            INSERT INTO crawler_logs
                (crawler_name, status, records_count, error_message, duration_ms)
            VALUES
                (:crawler_name, :status, :records_count, :error_message, :duration_ms)
        """),
        {
            "crawler_name": crawler_name,
            "status": status,
            "records_count": records_count,
            "error_message": error_message,
            "duration_ms": duration_ms,
        },
    )
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| DB 連線 | `uv run python -c "import asyncio; from db.connection import test_connection; print(asyncio.run(test_connection()))"` | `True` |
| Model 匯入 | `from db.models import DailyQuoteModel` | 無錯誤 |
| bulk_upsert | 測試寫入 10 筆再重複寫 | 無重複，筆數正確 |
| bulk_insert_ignore | 重複 URL 不寫入 | rowcount = 0 |

---

## 注意事項
- `expire_on_commit=False` 避免 commit 後存取欄位需重新 query
- `bulk_upsert` 的 `conflict_keys` 必須對應 DB 的唯一索引欄位
- 新聞用 `bulk_insert_ignore`（URL 重複直接跳過），行情用 `bulk_upsert`（覆蓋更新）
- `get_session()` 使用 context manager，確保每次操作後 session 自動 close


---