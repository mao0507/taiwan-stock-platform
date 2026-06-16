---
name: C-05-crawler-news-helpers
description: 建立新聞爬蟲輔助工具，包含 NewsDeduplicator（URL 去重）、StockMentionExtractor（從標題/內文解析股票代號）、NewsWriter（寫入 news + relations）。需在 C-02、C-03 完成後執行，與 C-04 可並行。
---

# C-05｜新聞輔助工具

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-02 完成（db/connection.py、db/repository.py）
- C-03 完成（BaseNewsCrawler 的 NewsItem）

## 輸出
- `crawlers/news/deduplicator.py` — URL 去重
- `crawlers/news/stock_mention_extractor.py` — 股票代號解析
- `crawlers/news/writer.py` — 新聞寫入

---

## 執行步驟

### Step 1｜crawlers/news/deduplicator.py

```python
# crawlers/news/deduplicator.py
from loguru import logger
from db.connection import get_session
from db.repository import get_existing_urls


class NewsDeduplicator:
    """
    新聞去重工具
    查詢 DB 已存在的 URL，過濾出尚未寫入的新聞
    使用 bulk query 避免 N+1 問題
    """

    async def filter_new(self, items: list) -> list:
        """
        items: 任何有 .url 屬性的物件列表
        回傳：過濾掉已存在 URL 的新列表
        """
        if not items:
            return []

        urls = [item.url for item in items]

        async with get_session() as session:
            existing = await get_existing_urls(session, urls)

        new_items = [item for item in items if item.url not in existing]

        logger.debug(
            f"[Deduplicator] {len(items)} items, "
            f"{len(existing)} existing, "
            f"{len(new_items)} new"
        )
        return new_items

    async def is_new_url(self, url: str) -> bool:
        """檢查單一 URL 是否為新的"""
        async with get_session() as session:
            existing = await get_existing_urls(session, [url])
        return url not in existing
```

---

### Step 2｜crawlers/news/stock_mention_extractor.py

```python
# crawlers/news/stock_mention_extractor.py
import re
import time
from loguru import logger
from db.connection import get_session
from db.repository import get_all_stock_map


class StockMentionExtractor:
    """
    從新聞標題/內文中解析提到的股票代號

    策略：
    1. 正則匹配四碼/五碼數字（台股代號格式）
    2. 比對股票名稱關鍵字（例：台積電 → 2330）

    快取：每 24 小時從 DB 刷新股票對照表
    """

    CACHE_TTL = 86400  # 24 小時（秒）
    STOCK_ID_PATTERN = re.compile(r"\b([0-9]{4,6})\b")

    def __init__(self) -> None:
        self._id_to_name: dict[str, str] = {}  # stock_id → name
        self._name_to_id: dict[str, str] = {}  # keyword → stock_id
        self._loaded_at: float = 0.0

    async def _ensure_loaded(self) -> None:
        """確認對照表已載入且未過期"""
        now = time.monotonic()
        if now - self._loaded_at < self.CACHE_TTL and self._id_to_name:
            return

        async with get_session() as session:
            self._id_to_name = await get_all_stock_map(session)

        # 建立名稱 → 代號的反向映射
        self._name_to_id = {}
        for stock_id, name in self._id_to_name.items():
            # 完整名稱
            self._name_to_id[name] = stock_id
            # 去除後綴（股份有限公司、科技等）
            short = self._shorten_name(name)
            if short and short != name:
                self._name_to_id[short] = stock_id

        self._loaded_at = now
        logger.debug(f"[StockMentionExtractor] Loaded {len(self._id_to_name)} stocks")

    def _shorten_name(self, name: str) -> str:
        """移除常見後綴，取得簡短名稱"""
        suffixes = ["股份有限公司", "有限公司", "科技", "控股", "集團", "國際"]
        result = name
        for suffix in suffixes:
            result = result.replace(suffix, "")
        return result.strip()

    async def extract(self, text: str) -> list[str]:
        """
        從文字中解析股票代號
        回傳：去重後的 stock_id 列表
        """
        if not text:
            return []

        await self._ensure_loaded()
        found: set[str] = set()

        # 1. 正則匹配數字代號（如 2330、00878）
        for match in self.STOCK_ID_PATTERN.finditer(text):
            code = match.group(1)
            if code in self._id_to_name:
                found.add(code)

        # 2. 股票名稱關鍵字匹配
        for keyword, stock_id in self._name_to_id.items():
            if len(keyword) >= 2 and keyword in text:  # 至少 2 字元避免誤判
                found.add(stock_id)

        return list(found)

    async def force_refresh(self) -> None:
        """強制刷新快取（新上市股票時使用）"""
        self._loaded_at = 0.0
        await self._ensure_loaded()


# 全域 extractor 實例
extractor = StockMentionExtractor()
```

---

### Step 3｜crawlers/news/writer.py

```python
# crawlers/news/writer.py
import uuid
from loguru import logger
from sqlalchemy import text

from db.connection import get_session
from db.models import NewsModel, NewsStockRelationModel
from db.repository import bulk_insert_ignore


class NewsWriter:
    """
    新聞寫入工具
    寫入 news 表 + news_stock_relations 表
    使用 INSERT ... ON CONFLICT DO NOTHING 避免重複
    所有操作在同一個 transaction 內完成
    """

    async def write(
        self,
        news_record: dict,
        stock_ids: list[str],
    ) -> bool:
        """
        寫入單則新聞

        Args:
            news_record: 新聞資料 dict（含 title, url, source 等）
            stock_ids: 相關股票代號列表

        Returns:
            True 表示新寫入，False 表示 URL 已存在（跳過）
        """
        async with get_session() as session:
            # 寫入 news（URL 重複則跳過）
            result = await bulk_insert_ignore(
                session,
                NewsModel,
                [news_record],
                conflict_key="url",
            )

            if result == 0:
                # URL 已存在，查詢現有 news_id
                row = await session.execute(
                    text("SELECT id FROM news WHERE url = :url"),
                    {"url": news_record["url"]},
                )
                existing = row.fetchone()
                if not existing:
                    return False
                news_id = str(existing[0])
                is_new = False
            else:
                # 取得剛寫入的 news_id
                row = await session.execute(
                    text("SELECT id FROM news WHERE url = :url"),
                    {"url": news_record["url"]},
                )
                existing = row.fetchone()
                if not existing:
                    return False
                news_id = str(existing[0])
                is_new = True

            # 寫入 news_stock_relations（跳過已存在的）
            if stock_ids:
                relations = [
                    {"news_id": news_id, "stock_id": sid}
                    for sid in stock_ids
                ]
                await bulk_insert_ignore(
                    session,
                    NewsStockRelationModel,
                    relations,
                    conflict_key="news_id",
                )

        return is_new

    async def write_batch(
        self,
        news_records: list[dict],
        stock_ids_map: dict[str, list[str]],  # url → stock_ids
    ) -> int:
        """
        批次寫入新聞

        Args:
            news_records: 新聞列表
            stock_ids_map: url → 相關股票代號 mapping

        Returns:
            實際新寫入筆數
        """
        if not news_records:
            return 0

        async with get_session() as session:
            # 批次寫入 news
            count = await bulk_insert_ignore(
                session,
                NewsModel,
                news_records,
                conflict_key="url",
            )

            # 查詢所有相關 news 的 id（含已存在的）
            urls = [r["url"] for r in news_records]
            result = await session.execute(
                text("SELECT id, url FROM news WHERE url = ANY(:urls)"),
                {"urls": urls},
            )
            url_to_id = {row[1]: str(row[0]) for row in result.fetchall()}

            # 建立 relations
            relations: list[dict] = []
            for url, news_id in url_to_id.items():
                for sid in stock_ids_map.get(url, []):
                    relations.append({"news_id": news_id, "stock_id": sid})

            if relations:
                # 去重（同一 news_id + stock_id 可能重複）
                seen: set[tuple] = set()
                unique_relations = []
                for r in relations:
                    key = (r["news_id"], r["stock_id"])
                    if key not in seen:
                        seen.add(key)
                        unique_relations.append(r)

                await bulk_insert_ignore(
                    session,
                    NewsStockRelationModel,
                    unique_relations,
                    conflict_key="news_id",
                )

        logger.debug(f"[NewsWriter] {count} news written, {len(relations)} relations")
        return count


# 全域 writer 實例
news_writer = NewsWriter()
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| Deduplicator | 傳入 5 筆，其中 2 筆 URL 已在 DB | 回傳 3 筆 |
| Extractor 數字匹配 | `extract("台積電(2330)上漲")` | 包含 `'2330'` |
| Extractor 名稱匹配 | `extract("台積電獲利創新高")` | 包含 `'2330'` |
| Extractor 快取 | 連續呼叫不重複查 DB | 第二次不觸發 DB query |
| NewsWriter 單筆 | 寫入新 URL | `True`，DB 新增一筆 |
| NewsWriter 重複 | 寫入已存在 URL | `False`，DB 無重複 |
| NewsWriter 批次 | 寫入 10 筆含 3 重複 | 7 筆新增 |

---

## 注意事項
- `StockMentionExtractor` 的名稱關鍵字至少 2 字元，避免單字誤判（如「鴻」）
- `force_refresh()` 在偵測到新上市股票時呼叫，確保對照表及時更新
- `NewsWriter.write_batch()` 效能遠優於逐筆 `write()`，新聞爬蟲優先使用批次版本
- relations 去重使用 set，避免同一則新聞提到同一股票多次


---