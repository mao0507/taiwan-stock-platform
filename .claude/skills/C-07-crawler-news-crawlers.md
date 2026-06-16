---
name: C-07-crawler-news-crawlers
description: 建立所有新聞類爬蟲，包含 MOPSNewsCrawler、CnyesNewsCrawler、YahooFinanceNewsCrawler、MoneyDJNewsCrawler、TWSeAnnouncementCrawler 共 5 支。當需要爬取 MOPS 重大訊息、鉅亨網 RSS、Yahoo 股市新聞時使用此 skill。需在 C-03、C-05 完成後執行。
---

# C-07｜新聞類爬蟲

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-03 完成（BaseNewsCrawler、HttpClient）
- C-05 完成（StockMentionExtractor、NewsWriter）

## 輸出
- 5 支新聞爬蟲

---

## Step 1｜crawlers/news/mops.py（MOPS 重大訊息）

```python
# crawlers/news/mops.py
from datetime import datetime, date
from loguru import logger
from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from crawlers.news.stock_mention_extractor import extractor
from db.models import NewsSourceEnum, NewsCategoryEnum


class MOPSNewsCrawler(BaseNewsCrawler):
    """
    公開資訊觀測站重大訊息爬蟲
    資料來源：MOPS t05sr010_1
    盤中每 15 分鐘執行、盤後 16:00 補爬
    """

    crawler_name = "MOPSNewsCrawler"
    referer_url = "https://mops.twse.com.tw/"
    BASE_URL = "https://mops.twse.com.tw/mops/web/ajax_t05sr010_1"

    # 公告類型關鍵字 → NewsCategory 映射
    CATEGORY_MAP = {
        "財務報告": NewsCategoryEnum.MAJOR,
        "財報": NewsCategoryEnum.MAJOR,
        "董事會": NewsCategoryEnum.MAJOR,
        "法說會": NewsCategoryEnum.ANALYST,
        "停止": NewsCategoryEnum.OFFICIAL,
        "恢復": NewsCategoryEnum.OFFICIAL,
        "變更": NewsCategoryEnum.OFFICIAL,
    }

    async def fetch_news_list(self) -> list[dict]:
        today = date.today().strftime("%Y%m%d")
        try:
            data = await self._fetch_json(
                self.BASE_URL,
                params={
                    "encodeURIComponent": "1",
                    "step": "1",
                    "TYPEK": "all",
                    "off": "1",
                    "firstin": "1",
                    "date": today,
                    "id": "",
                    "key": "",
                },
            )
            return data if isinstance(data, list) else data.get("data", [])
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] fetch failed: {e}")
            return []

    async def parse_news_item(self, raw: dict) -> NewsItem | None:
        """
        MOPS 資料結構：
        {
            "公司代號": "2330",
            "公司名稱": "台積電",
            "發言日期": "113/01/15",
            "發言時間": "14:30:00",
            "主旨": "公告...",
            "序號": "xxx"
        }
        """
        try:
            stock_id = str(raw.get("公司代號", "")).strip()
            company = str(raw.get("公司名稱", "")).strip()
            title = str(raw.get("主旨", "")).strip()
            date_str = str(raw.get("發言日期", "")).strip()
            time_str = str(raw.get("發言時間", "00:00:00")).strip()
            seq = str(raw.get("序號", "")).strip()

            if not title or not stock_id:
                return None

            # 解析日期（民國年）
            from pipeline.cleaner import DataCleaner
            d = DataCleaner.parse_tw_date(date_str)
            if not d:
                return None

            # 組合 published_at
            try:
                published_at = datetime.combine(
                    d,
                    datetime.strptime(time_str, "%H:%M:%S").time(),
                )
            except ValueError:
                published_at = datetime.combine(d, datetime.min.time())

            # 建立唯一 URL（MOPS 無標準 URL，用序號組合）
            url = f"https://mops.twse.com.tw/mops/web/t05sr010_1?seq={seq}&date={date_str}"

            # 判斷 category
            category = NewsCategoryEnum.MAJOR
            for keyword, cat in self.CATEGORY_MAP.items():
                if keyword in title:
                    category = cat
                    break

            return NewsItem(
                title=f"【{company}】{title}",
                url=url,
                source=NewsSourceEnum.MOPS,
                category=category,
                published_at=published_at,
                is_mops_permanent=True,
                related_stock_ids=[stock_id] if stock_id.isdigit() else [],
            )
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] parse error: {e}, raw={raw}")
            return None
```

---

## Step 2｜crawlers/news/cnyes.py（鉅亨網 RSS）

```python
# crawlers/news/cnyes.py
import feedparser
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from loguru import logger
from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from crawlers.news.stock_mention_extractor import extractor
from db.models import NewsSourceEnum, NewsCategoryEnum


class CnyesNewsCrawler(BaseNewsCrawler):
    """
    鉅亨網台股新聞 RSS 爬蟲
    盤前 08:00 一次 + 盤中每 30 分鐘
    """

    crawler_name = "CnyesNewsCrawler"
    RSS_URL = "https://feeds.cnyes.com/market/tw/news.rss"

    async def fetch_news_list(self) -> list:
        """使用 feedparser 解析 RSS"""
        try:
            response_text = await self._fetch_text(self.RSS_URL)
            feed = feedparser.parse(response_text)
            return feed.entries
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] RSS fetch failed: {e}")
            return []

    async def parse_news_item(self, raw) -> NewsItem | None:
        try:
            title = getattr(raw, "title", "").strip()
            url = getattr(raw, "link", "").strip()
            summary = getattr(raw, "summary", None)

            if not title or not url:
                return None

            # 解析發布時間
            published_at = datetime.now(timezone.utc)
            if hasattr(raw, "published"):
                try:
                    published_at = parsedate_to_datetime(raw.published)
                except Exception:
                    pass

            # 解析關聯股票
            full_text = f"{title} {summary or ''}"
            stock_ids = await extractor.extract(full_text)

            return NewsItem(
                title=title,
                url=url,
                source=NewsSourceEnum.CNYES,
                category=NewsCategoryEnum.MARKET,
                published_at=published_at,
                summary=summary[:500] if summary else None,
                related_stock_ids=stock_ids,
            )
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] parse error: {e}")
            return None
```

---

## Step 3｜crawlers/news/yahoo.py（Yahoo 奇摩股市）

```python
# crawlers/news/yahoo.py
from datetime import datetime, timezone
from bs4 import BeautifulSoup
from loguru import logger
from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from db.models import NewsSourceEnum, NewsCategoryEnum
from db.connection import get_session
from db.repository import get_all_stock_map


class YahooFinanceNewsCrawler(BaseNewsCrawler):
    """
    Yahoo 奇摩股市個股新聞爬蟲
    針對熱門/追蹤股票逐一抓取
    盤中每 30 分鐘執行
    """

    crawler_name = "YahooFinanceNewsCrawler"
    referer_url = "https://tw.stock.yahoo.com/"
    BASE_URL = "https://tw.stock.yahoo.com/quote/{stock_id}/news"

    # 只爬取前 N 支成交量最大的股票（避免請求過多）
    MAX_STOCKS = 50

    async def fetch_news_list(self) -> list[dict]:
        """取得熱門股票列表，逐一抓取新聞"""
        async with get_session() as session:
            stock_map = await get_all_stock_map(session)

        # 簡化：只取 TWSE 前 50 支（實際可依成交量排序）
        stock_ids = list(stock_map.keys())[:self.MAX_STOCKS]

        all_items = []
        for stock_id in stock_ids:
            try:
                items = await self._fetch_stock_news(stock_id)
                all_items.extend(items)
                await self._random_delay()
            except Exception as e:
                logger.warning(f"[{self.crawler_name}] {stock_id} failed: {e}")
                continue

        return all_items

    async def _fetch_stock_news(self, stock_id: str) -> list[dict]:
        url = self.BASE_URL.format(stock_id=stock_id)
        html = await self._fetch_text(url)
        soup = BeautifulSoup(html, "lxml")

        items = []
        # Yahoo 新聞列表選擇器（可能隨版面更新）
        for article in soup.select("li.js-stream-content, div[data-testid='news-item']"):
            try:
                a_tag = article.find("a", href=True)
                if not a_tag:
                    continue
                title = a_tag.get_text(strip=True)
                link = a_tag["href"]
                if not link.startswith("http"):
                    link = f"https://tw.stock.yahoo.com{link}"

                items.append({
                    "title": title,
                    "url": link,
                    "stock_id": stock_id,
                    "published_at": datetime.now(timezone.utc),
                })
            except Exception:
                continue

        return items

    async def parse_news_item(self, raw: dict) -> NewsItem | None:
        if not raw.get("title") or not raw.get("url"):
            return None

        return NewsItem(
            title=raw["title"],
            url=raw["url"],
            source=NewsSourceEnum.YAHOO,
            category=NewsCategoryEnum.MARKET,
            published_at=raw.get("published_at", datetime.now(timezone.utc)),
            related_stock_ids=[raw["stock_id"]] if raw.get("stock_id") else [],
        )
```

---

## Step 4｜crawlers/news/moneydj.py 與 twse_announcement.py（骨架）

```python
# crawlers/news/moneydj.py
class MoneyDJNewsCrawler(BaseNewsCrawler):
    """
    MoneyDJ 台股新聞爬蟲
    盤後 14:00 執行一次
    """
    crawler_name = "MoneyDJNewsCrawler"
    # URL: https://www.moneydj.com/KMDJ/News/NewsCategory.aspx?a=Taiwan
    # 解析 HTML 表格，抓取標題、時間、連結


# crawlers/news/twse_announcement.py
class TWSeAnnouncementCrawler(BaseNewsCrawler):
    """
    證交所公告爬蟲（停復牌、變更交易方式）
    盤後 14:00 執行一次
    """
    crawler_name = "TWSeAnnouncementCrawler"
    # URL: https://www.twse.com.tw/rwd/zh/announcement/...
    # category = official
    # is_mops_permanent = False
```

---

## 驗收檢查

| 爬蟲 | 測試方式 | 預期結果 |
|------|---------|---------|
| `MOPSNewsCrawler` | `await crawler.run()` | DB news 新增今日 MOPS 公告 |
| `CnyesNewsCrawler` | `await crawler.run()` | DB news 新增鉅亨新聞，含股票關聯 |
| `YahooFinanceNewsCrawler` | `await crawler.run()` | DB news 新增 Yahoo 新聞 |
| 重複執行 | 執行兩次 | URL 重複不重複寫入 |
| MOPS 股票關聯 | 查 news_stock_relations | 每則 MOPS 新聞有對應 stock_id |
| 鉅亨股票關聯 | 標題含「台積電」 | relations 含 2330 |

---

## 注意事項
- MOPS 的 URL 用序號組合（無官方永久連結），確保唯一性即可
- Yahoo 爬蟲的 HTML 選擇器可能隨 Yahoo 改版失效，需定期維護
- 新聞爬蟲的 `is_mops_permanent` 只有 MOPS 重大訊息設為 `True`
- 鉅亨 RSS 是最穩定的新聞來源，建議優先維護


---