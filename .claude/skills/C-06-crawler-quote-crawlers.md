---
name: C-06-crawler-quote-crawlers
description: 建立所有行情類爬蟲，包含 TWSEDailyQuote、TPEXDailyQuote、MarketIndex、InstitutionalTWSE/TPEX、MarginTWSE/TPEX、Sector 共 8 支爬蟲。當需要從 TWSE/TPEX API 爬取每日收盤資料時使用此 skill。需在 C-03、C-04 完成後執行。
---

# C-06｜行情類爬蟲

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-03 完成（BaseCrawler、HttpClient）
- C-04 完成（DataCleaner、DataValidator、DataWriter、RedisPublisher）

## 輸出
- 8 支行情爬蟲（皆可獨立執行）

---

## Step 1｜crawlers/quote/market_index.py

```python
# crawlers/quote/market_index.py
from datetime import date, datetime
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class MarketIndexCrawler(BaseCrawler):
    """
    大盤加權指數爬蟲
    資料來源：TWSE 大盤統計
    每日 14:35 執行
    """

    crawler_name = "MarketIndexCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY_ALL"

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            "https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX",
            params={"date": today, "type": "MS"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat not OK: {data.get('stat')}")
            return 0

        # 解析大盤指數（找 TAIEX 那一行）
        tables = data.get("tables", [])
        record = self._parse_taiex(tables)

        if not record:
            logger.warning(f"[{self.crawler_name}] TAIEX row not found")
            return 0

        count = await DataWriter.write_market_index([record])
        await publisher.publish_done(self.crawler_name, date.today(), count)
        return count

    def _parse_taiex(self, tables: list) -> dict | None:
        """從 tables 中找到加權指數那一行"""
        for table in tables:
            fields = table.get("fields", [])
            data = table.get("data", [])
            if not data:
                continue
            for row in data:
                # 找加權指數行
                if len(row) >= 4 and "加權" in str(row[0]):
                    try:
                        return {
                            "date": date.today(),
                            "taiex_close": DataCleaner.parse_numeric(row[1]),
                            "taiex_change": DataCleaner.parse_change(row[2]),
                            "taiex_change_pct": DataCleaner.parse_change(row[3]),
                            "total_volume": DataCleaner.parse_numeric(row[4]) if len(row) > 4 else 0,
                            "total_value": DataCleaner.parse_numeric(row[5]) if len(row) > 5 else 0,
                            "up_count": 0,
                            "down_count": 0,
                            "flat_count": 0,
                            "limit_up_count": 0,
                            "limit_down_count": 0,
                        }
                    except (IndexError, Exception) as e:
                        logger.warning(f"Parse TAIEX row error: {e}")
        return None
```

---

## Step 2｜crawlers/quote/twse_daily.py

```python
# crawlers/quote/twse_daily.py
from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.validator import DataValidator
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class TWSEDailyQuoteCrawler(BaseCrawler):
    """
    上市每日收盤行情爬蟲
    資料來源：TWSE MI_INDEX
    每日 14:40 執行
    """

    crawler_name = "TWSEDailyQuoteCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX"

    # 非股票資料的識別關鍵字（過濾用）
    SKIP_KEYWORDS = ["合計", "小計", "ETF", "指數", "基金"]

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            self.BASE_URL,
            params={"date": today, "type": "ALLBUT0999"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat={data.get('stat')}")
            return 0

        records = []
        stocks_to_upsert = []

        for table in data.get("tables", []):
            for row in table.get("data", []):
                record = self._parse_row(row, date.today())
                if record:
                    records.append(record)
                    # 同步更新 stocks 表
                    if record.get("_stock_name"):
                        stocks_to_upsert.append({
                            "id": record["stock_id"],
                            "name": record.pop("_stock_name"),
                            "market": "TWSE",
                            "is_active": True,
                        })

        # 寫入 daily_quotes
        count = await DataWriter.write_daily_quotes(records)
        # 更新 stocks 表（新上市股票）
        if stocks_to_upsert:
            await DataWriter.upsert_stocks(stocks_to_upsert)

        await publisher.publish_done(self.crawler_name, date.today(), count)
        logger.info(f"[{self.crawler_name}] {count} quotes written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        """
        解析單筆行情資料
        TWSE MI_INDEX 欄位順序：
        [0]代號 [1]名稱 [2]成交股數 [3]成交筆數 [4]成交金額
        [5]開盤價 [6]最高價 [7]最低價 [8]收盤價 [9]漲跌(+/-) [10]漲跌價差
        """
        if len(row) < 11:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        stock_name = str(row[1]).strip()

        # 過濾非股票行
        if not stock_id.isdigit():
            return None
        for kw in self.SKIP_KEYWORDS:
            if kw in stock_name:
                return None

        open_ = DataCleaner.parse_numeric(row[5])
        high = DataCleaner.parse_numeric(row[6])
        low = DataCleaner.parse_numeric(row[7])
        close = DataCleaner.parse_numeric(row[8])
        volume_raw = DataCleaner.parse_numeric(row[2])

        # 基本驗證
        if any(v is None for v in [open_, high, low, close]):
            return None
        if not DataValidator.validate_quote(
            {"open": open_, "high": high, "low": low, "close": close, "volume": 1},
            stock_id=stock_id,
        ):
            return None

        # 漲跌：row[9] 為 +/- 符號，row[10] 為數值
        sign = str(row[9]).strip()
        change_val = DataCleaner.parse_change(row[10])
        if change_val is not None and sign == "-":
            change_val = -abs(change_val)

        # 計算漲跌幅
        prev_close = close - (change_val or 0)
        change_pct = (change_val / prev_close * 100) if prev_close and change_val else None

        return {
            "date": trade_date,
            "stock_id": stock_id,
            "open": open_,
            "high": high,
            "low": low,
            "close": close,
            "volume": int(volume_raw or 0),
            "value": int(DataCleaner.parse_numeric(row[4]) or 0),
            "change": change_val,
            "change_pct": round(float(change_pct), 2) if change_pct else None,
            "transaction_count": int(DataCleaner.parse_numeric(row[3]) or 0),
            "_stock_name": stock_name,  # 暫存，寫入前 pop
        }
```

---

## Step 3｜crawlers/quote/institutional_twse.py

```python
# crawlers/quote/institutional_twse.py
from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class InstitutionalCrawler(BaseCrawler):
    """
    上市三大法人買賣超爬蟲
    資料來源：TWSE T86
    每日 15:30 執行
    """

    crawler_name = "InstitutionalCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/fund/T86"

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            self.BASE_URL,
            params={"date": today, "selectType": "ALLBUT0999"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat={data.get('stat')}")
            return 0

        records = []
        for row in data.get("data", []):
            record = self._parse_row(row, date.today())
            if record:
                records.append(record)

        count = await DataWriter.write_institutional(records)
        await publisher.publish_done(self.crawler_name, date.today(), count)
        logger.info(f"[{self.crawler_name}] {count} records written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        """
        欄位：[0]代號 [1]名稱
        [2]外資買 [3]外資賣 [4]外資淨
        [5]投信買 [6]投信賣 [7]投信淨
        [8]自營買 [9]自營賣 [10]自營淨
        [11]三大合計
        """
        if len(row) < 12:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        if not stock_id.isdigit():
            return None

        def to_int(v: str) -> int:
            n = DataCleaner.parse_numeric(v)
            return int(n * 1000) if n else 0  # TWSE 單位為千元

        foreign_buy = to_int(row[2])
        foreign_sell = to_int(row[3])
        trust_buy = to_int(row[5])
        trust_sell = to_int(row[6])
        dealer_buy = to_int(row[8])
        dealer_sell = to_int(row[9])

        return {
            "date": trade_date,
            "stock_id": stock_id,
            "foreign_buy": foreign_buy,
            "foreign_sell": foreign_sell,
            "foreign_net": foreign_buy - foreign_sell,
            "trust_buy": trust_buy,
            "trust_sell": trust_sell,
            "trust_net": trust_buy - trust_sell,
            "dealer_buy": dealer_buy,
            "dealer_sell": dealer_sell,
            "dealer_net": dealer_buy - dealer_sell,
            "total_net": (foreign_buy - foreign_sell) + (trust_buy - trust_sell) + (dealer_buy - dealer_sell),
        }
```

---

## Step 4｜crawlers/quote/margin_twse.py

```python
# crawlers/quote/margin_twse.py
from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class MarginTradingCrawler(BaseCrawler):
    """
    上市融資融券爬蟲
    資料來源：TWSE MI_MARGN
    每日 16:00 執行
    """

    crawler_name = "MarginTradingCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN"

    async def crawl(self) -> int:
        today = date.today().strftime("%Y%m%d")
        data = await self._fetch_json(
            self.BASE_URL,
            params={"date": today, "selectType": "MS"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat={data.get('stat')}")
            return 0

        records = []
        for table in data.get("tables", []):
            for row in table.get("data", []):
                record = self._parse_row(row, date.today())
                if record:
                    records.append(record)

        count = await DataWriter.write_margin(records)
        await publisher.publish_done(self.crawler_name, date.today(), count)
        logger.info(f"[{self.crawler_name}] {count} records written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        """
        欄位：[0]代號 [1]名稱
        [2]融資買進 [3]融資賣出 [4]融資現償 [5]融資餘額 [6]融資限額
        [7]融券賣出 [8]融券買進 [9]融券現償 [10]融券餘額 [11]融券限額
        [12]資券互抵
        """
        if len(row) < 13:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        if not stock_id.isdigit():
            return None

        def to_int(v: str) -> int:
            n = DataCleaner.parse_numeric(v)
            return int(n) if n else 0

        margin_balance = to_int(row[5])
        margin_prev = margin_balance - (to_int(row[2]) - to_int(row[3]) - to_int(row[4]))
        short_balance = to_int(row[10])
        short_prev = short_balance - (to_int(row[7]) - to_int(row[8]) - to_int(row[9]))

        return {
            "date": trade_date,
            "stock_id": stock_id,
            "margin_balance": margin_balance,
            "margin_change": margin_balance - margin_prev,
            "margin_limit": to_int(row[6]),
            "short_balance": short_balance,
            "short_change": short_balance - short_prev,
            "short_limit": to_int(row[11]),
            "offset": to_int(row[12]),
        }
```

---

## Step 5｜其餘爬蟲（骨架）

以下爬蟲結構與上方相同，主要差異在資料來源 URL 與解析邏輯：

```python
# crawlers/quote/tpex_daily.py
class TPEXDailyQuoteCrawler(BaseCrawler):
    crawler_name = "TPEXDailyQuoteCrawler"
    # URL: https://www.tpex.org.tw/web/stock/aftertrading/otc_quotes_no1430/stk_wn1430_result.php
    # 民國年日期格式（需用 DataCleaner.parse_tw_date）


# crawlers/quote/institutional_tpex.py
class InstitutionalTPEXCrawler(BaseCrawler):
    crawler_name = "InstitutionalTPEXCrawler"
    # URL: https://www.tpex.org.tw/web/stock/3insti/daily_trade/3itrade_print.php


# crawlers/quote/margin_tpex.py
class MarginTradingTPEXCrawler(BaseCrawler):
    crawler_name = "MarginTradingTPEXCrawler"
    # URL: https://www.tpex.org.tw/web/stock/margin_trading/margin_balance/margin_bal_result.php


# crawlers/quote/sector.py
class SectorCrawler(BaseCrawler):
    crawler_name = "SectorCrawler"
    # URL: https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX（type=IND）
```

---

## 驗收檢查

| 爬蟲 | 測試方式 | 預期結果 |
|------|---------|---------|
| `MarketIndexCrawler` | `await crawler.run()` | DB market_index 新增一筆 |
| `TWSEDailyQuoteCrawler` | `await crawler.run()` | DB daily_quotes 新增 900+ 筆 |
| `InstitutionalCrawler` | `await crawler.run()` | DB institutional_trading 新增 900+ 筆 |
| `MarginTradingCrawler` | `await crawler.run()` | DB margin_trading 新增 900+ 筆 |
| 重複執行 | 執行兩次同一爬蟲 | 第二次 upsert，筆數不增加 |
| Redis 通知 | 執行後查 Redis | 對應 channel 有訊息 |

---

## 注意事項
- TWSE 法人資料單位為「千元」，寫入 DB 前需乘以 1000
- 融資融券「增減」需計算：今日餘額 - 前日餘額（TWSE 不直接提供增減值）
- TPEX 日期格式為民國年，需用 `DataCleaner.parse_tw_date()` 轉換
- 爬蟲失敗時由 `BaseCrawler.run()` 記錄 crawler_logs，不需各爬蟲自行處理


---