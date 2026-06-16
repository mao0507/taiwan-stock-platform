---
name: C-03-crawler-base-classes
description: 建立爬蟲核心基礎類別，包含 HttpClient（httpx async）、BaseCrawler（retry/delay/log）、BaseNewsCrawler（fetch/parse/write 流程）。當需要建立可重用的爬蟲基底時使用此 skill。需在 C-01、C-02 完成後執行。
---

# C-03｜爬蟲核心基礎類別

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-01 完成（專案骨架）
- C-02 完成（db/connection.py、db/repository.py）

## 輸出
- `crawlers/base/http_client.py` — async HTTP 客戶端
- `crawlers/base/base_crawler.py` — 爬蟲基底抽象類別
- `crawlers/base/base_news_crawler.py` — 新聞爬蟲基底

---

## 執行步驟

### Step 1｜crawlers/base/http_client.py

```python
# crawlers/base/http_client.py
import random
from typing import Any

import httpx
from loguru import logger

# 常用 User-Agent 列表（模擬真實瀏覽器）
USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4_1) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
]

BASE_HEADERS = {
    "Accept": "application/json, text/html, */*",
    "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
}


class HttpClient:
    """
    httpx AsyncClient 封裝
    - 隨機 User-Agent
    - 統一 timeout
    - Connection pool
    - HTTP/2 支援
    """

    def __init__(
        self,
        timeout_connect: float = 10.0,
        timeout_read: float = 30.0,
        max_connections: int = 10,
    ) -> None:
        self._client: httpx.AsyncClient | None = None
        self._timeout = httpx.Timeout(
            connect=timeout_connect,
            read=timeout_read,
            write=10.0,
            pool=5.0,
        )
        self._limits = httpx.Limits(
            max_connections=max_connections,
            max_keepalive_connections=5,
        )

    async def __aenter__(self) -> "HttpClient":
        self._client = httpx.AsyncClient(
            timeout=self._timeout,
            limits=self._limits,
            http2=True,
            follow_redirects=True,
            headers={
                **BASE_HEADERS,
                "User-Agent": random.choice(USER_AGENTS),
            },
        )
        return self

    async def __aexit__(self, *_: Any) -> None:
        if self._client:
            await self._client.aclose()
            self._client = None

    async def get(
        self,
        url: str,
        params: dict | None = None,
        headers: dict | None = None,
        referer: str | None = None,
    ) -> httpx.Response:
        if not self._client:
            raise RuntimeError("HttpClient not initialized. Use async with.")

        req_headers: dict = {}
        if referer:
            req_headers["Referer"] = referer
        if headers:
            req_headers.update(headers)

        response = await self._client.get(url, params=params, headers=req_headers or None)
        response.raise_for_status()
        return response
```

---

### Step 2｜crawlers/base/base_crawler.py

```python
# crawlers/base/base_crawler.py
import asyncio
import random
import time
from abc import ABC, abstractmethod
from typing import Any

from loguru import logger
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
    before_sleep_log,
)
import logging

from config import settings
from db.connection import get_session
from db.repository import write_crawler_log
from .http_client import HttpClient


class BaseCrawler(ABC):
    """
    所有爬蟲的抽象基底類別

    子類別必須實作：
    - crawl() → 執行爬取並回傳寫入筆數

    子類別可覆寫：
    - crawler_name → 爬蟲名稱（用於 log）
    - referer_url → HTTP Referer header
    """

    crawler_name: str = "BaseCrawler"
    referer_url: str | None = None

    def __init__(self) -> None:
        self._retry_count = settings.retry_count
        self._delay_min = settings.request_delay_min
        self._delay_max = settings.request_delay_max

    @abstractmethod
    async def crawl(self) -> int:
        """執行爬取，回傳成功寫入筆數"""
        ...

    async def run(self) -> None:
        """
        完整執行流程（含計時、log、retry）
        由排程器呼叫
        """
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
            raise

    async def _run_with_retry(self) -> int:
        """帶 retry 的執行"""
        attempt = 0
        last_error: Exception | None = None

        while attempt < self._retry_count:
            try:
                return await self.crawl()
            except Exception as e:
                attempt += 1
                last_error = e
                if attempt < self._retry_count:
                    wait = min(60 * attempt, 300)  # 最多等 5 分鐘
                    logger.warning(
                        f"[{self.crawler_name}] Attempt {attempt} failed: {e}. "
                        f"Retrying in {wait}s..."
                    )
                    await asyncio.sleep(wait)

        raise last_error or RuntimeError(f"{self.crawler_name} failed after {self._retry_count} attempts")

    async def _random_delay(self) -> None:
        """請求間隨機延遲，避免對目標網站造成負擔"""
        delay = random.uniform(self._delay_min, self._delay_max)
        await asyncio.sleep(delay)

    async def _fetch_json(
        self,
        url: str,
        params: dict | None = None,
        headers: dict | None = None,
    ) -> Any:
        """通用 JSON 請求"""
        await self._random_delay()
        async with HttpClient() as client:
            response = await client.get(
                url,
                params=params,
                headers=headers,
                referer=self.referer_url,
            )
            return response.json()

    async def _fetch_text(
        self,
        url: str,
        params: dict | None = None,
    ) -> str:
        """通用 Text/HTML 請求"""
        await self._random_delay()
        async with HttpClient() as client:
            response = await client.get(url, params=params, referer=self.referer_url)
            return response.text
```

---

### Step 3｜crawlers/base/base_news_crawler.py

```python
# crawlers/base/base_news_crawler.py
from abc import abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from loguru import logger

from db.connection import get_session
from db.models import NewsModel, NewsStockRelationModel, NewsCategoryEnum, NewsSourceEnum
from db.repository import bulk_insert_ignore, get_existing_urls
from .base_crawler import BaseCrawler


@dataclass
class NewsItem:
    """標準化新聞資料結構"""
    title: str
    url: str
    source: NewsSourceEnum
    category: NewsCategoryEnum
    published_at: datetime
    summary: str | None = None
    is_mops_permanent: bool = False
    related_stock_ids: list[str] = field(default_factory=list)


class BaseNewsCrawler(BaseCrawler):
    """
    新聞爬蟲基底類別

    子類別必須實作：
    - fetch_news_list() → 取得原始新聞列表
    - parse_news_item(raw) → 解析單則新聞為 NewsItem

    流程：fetch → parse → deduplicate → write
    """

    @abstractmethod
    async def fetch_news_list(self) -> list[Any]:
        """取得原始新聞列表（格式由各爬蟲定義）"""
        ...

    @abstractmethod
    async def parse_news_item(self, raw: Any) -> NewsItem | None:
        """
        解析單則新聞
        回傳 None 表示跳過此則
        """
        ...

    async def crawl(self) -> int:
        """
        新聞爬取主流程：
        1. fetch_news_list()
        2. parse 每一則
        3. 去重（查 DB 已存在 URL）
        4. 批次寫入 news + news_stock_relations
        """
        raw_list = await self.fetch_news_list()
        logger.debug(f"[{self.crawler_name}] Fetched {len(raw_list)} raw items")

        # Parse
        parsed: list[NewsItem] = []
        for raw in raw_list:
            try:
                item = await self.parse_news_item(raw)
                if item:
                    parsed.append(item)
            except Exception as e:
                logger.warning(f"[{self.crawler_name}] Parse error: {e}")
                continue

        if not parsed:
            return 0

        # 去重
        urls = [item.url for item in parsed]
        async with get_session() as session:
            existing_urls = await get_existing_urls(session, urls)

        new_items = [item for item in parsed if item.url not in existing_urls]
        logger.debug(
            f"[{self.crawler_name}] {len(parsed)} parsed, "
            f"{len(existing_urls)} existing, {len(new_items)} new"
        )

        if not new_items:
            return 0

        # 寫入
        count = await self._write_news(new_items)
        return count

    async def _write_news(self, items: list[NewsItem]) -> int:
        """批次寫入 news 與 news_stock_relations"""
        news_records = [
            {
                "title": item.title,
                "summary": item.summary,
                "source": item.source.value,
                "url": item.url,
                "published_at": item.published_at,
                "category": item.category.value,
                "is_mops_permanent": item.is_mops_permanent,
            }
            for item in items
        ]

        async with get_session() as session:
            # 寫入 news（URL 重複跳過）
            count = await bulk_insert_ignore(
                session, NewsModel, news_records, conflict_key="url"
            )

            # 查詢剛寫入的 news_id（依 URL）
            from sqlalchemy import text, select
            urls = [item.url for item in items]
            result = await session.execute(
                text("SELECT id, url FROM news WHERE url = ANY(:urls)"),
                {"urls": urls},
            )
            url_to_id = {row[1]: str(row[0]) for row in result.fetchall()}

            # 建立 news_stock_relations
            relations = []
            for item in items:
                news_id = url_to_id.get(item.url)
                if not news_id:
                    continue
                for stock_id in item.related_stock_ids:
                    relations.append({"news_id": news_id, "stock_id": stock_id})

            if relations:
                await bulk_insert_ignore(
                    session,
                    NewsStockRelationModel,
                    relations,
                    conflict_key="news_id",  # 複合主鍵，此為第一個
                )

        return count
```

---

## 驗收檢查

| 項目 | 方式 | 預期結果 |
|------|------|---------|
| HttpClient | `async with HttpClient() as c: r = await c.get("https://httpbin.org/get")` | 200 回應 |
| BaseCrawler | 繼承並實作 `crawl()`，呼叫 `run()` | log 顯示 start / done |
| retry 機制 | 讓 `crawl()` 拋出例外 | 重試 3 次後記錄 failed log |
| random delay | 連續呼叫 `_random_delay()` | 實際等待 1~3 秒 |
| BaseNewsCrawler | 繼承並實作兩個方法 | 新聞正確寫入 DB |

---

## 注意事項
- `HttpClient` 每次請求都隨機換 User-Agent（在 `__aenter__` 時設定）
- retry 採用遞增等待（1次失敗等60s，2次等120s，最多300s），避免雪崩
- `BaseNewsCrawler._write_news()` 在同一個 session 中完成 news + relations，確保原子性
- 新聞去重在應用層（Python set 比對），不依賴 DB exception 處理重複


---