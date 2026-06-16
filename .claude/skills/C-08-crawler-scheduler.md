---
name: C-08-crawler-scheduler
description: 建立爬蟲排程系統，使用 APScheduler AsyncIOScheduler 設定所有行情與新聞爬蟲的執行時間。包含台灣時區設定、週一至週五限制、misfire grace time、graceful shutdown。需在 C-06、C-07 完成後執行。
---

# C-08｜排程系統

## 角色
後端工程師 C — Crawler Service

## 輸入
- C-06 完成（所有行情爬蟲）
- C-07 完成（所有新聞爬蟲）

## 輸出
- `scheduler/jobs.py` — 完整排程設定

---

## 執行步驟

### Step 1｜scheduler/jobs.py

```python
# scheduler/jobs.py
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from loguru import logger

# 行情爬蟲
from crawlers.quote.market_index import MarketIndexCrawler
from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.institutional_tpex import InstitutionalTPEXCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler
from crawlers.quote.margin_tpex import MarginTradingTPEXCrawler
from crawlers.quote.sector import SectorCrawler

# 新聞爬蟲
from crawlers.news.mops import MOPSNewsCrawler
from crawlers.news.cnyes import CnyesNewsCrawler
from crawlers.news.yahoo import YahooFinanceNewsCrawler
from crawlers.news.moneydj import MoneyDJNewsCrawler
from crawlers.news.twse_announcement import TWSeAnnouncementCrawler

TZ = "Asia/Taipei"
WEEKDAYS = "mon-fri"
MISFIRE_GRACE = 900  # 15 分鐘（秒），超過則跳過此次


# ── Runner helpers ──

async def run_crawler(crawler_class: type) -> None:
    """安全執行爬蟲，捕捉例外不影響排程"""
    crawler = crawler_class()
    try:
        await crawler.run()
    except Exception as e:
        logger.error(f"[Scheduler] {crawler_class.__name__} error: {e}")


async def start_scheduler() -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler(timezone=TZ)

    # ──────────────────────────────────────────
    # 行情排程（僅週一至週五）
    # ──────────────────────────────────────────

    # 14:35 大盤指數
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=35, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarketIndexCrawler],
        id="market_index",
        name="大盤指數",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 14:40 上市個股行情
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=40, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TWSEDailyQuoteCrawler],
        id="twse_daily",
        name="上市每日行情",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 14:45 上櫃個股行情
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=45, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TPEXDailyQuoteCrawler],
        id="tpex_daily",
        name="上櫃每日行情",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 15:30 三大法人（上市）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=15, minute=30, day_of_week=WEEKDAYS, timezone=TZ),
        args=[InstitutionalCrawler],
        id="institutional_twse",
        name="上市三大法人",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 15:32 三大法人（上櫃）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=15, minute=32, day_of_week=WEEKDAYS, timezone=TZ),
        args=[InstitutionalTPEXCrawler],
        id="institutional_tpex",
        name="上櫃三大法人",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:00 融資融券（上市）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingCrawler],
        id="margin_twse",
        name="上市融資融券",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:02 融資融券（上櫃）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=2, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingTPEXCrawler],
        id="margin_tpex",
        name="上櫃融資融券",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:05 類股指數
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=5, day_of_week=WEEKDAYS, timezone=TZ),
        args=[SectorCrawler],
        id="sector",
        name="類股指數",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # ──────────────────────────────────────────
    # 新聞排程
    # ──────────────────────────────────────────

    # 08:00 每日盤前 - 鉅亨新聞
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=8, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[CnyesNewsCrawler],
        id="cnyes_premarket",
        name="盤前鉅亨新聞",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 09:00 ~ 13:30 每 15 分鐘 - MOPS 重大訊息
    scheduler.add_job(
        run_crawler,
        CronTrigger(
            hour="9-13", minute="0,15,30,45",
            day_of_week=WEEKDAYS, timezone=TZ,
        ),
        args=[MOPSNewsCrawler],
        id="mops_intraday",
        name="盤中MOPS",
        misfire_grace_time=300,
        replace_existing=True,
    )

    # 09:00 ~ 13:30 每 30 分鐘 - 鉅亨新聞
    scheduler.add_job(
        run_crawler,
        CronTrigger(
            hour="9-13", minute="0,30",
            day_of_week=WEEKDAYS, timezone=TZ,
        ),
        args=[CnyesNewsCrawler],
        id="cnyes_intraday",
        name="盤中鉅亨新聞",
        misfire_grace_time=300,
        replace_existing=True,
    )

    # 09:00 ~ 13:30 每 30 分鐘 - Yahoo 新聞
    scheduler.add_job(
        run_crawler,
        CronTrigger(
            hour="9-13", minute="5,35",
            day_of_week=WEEKDAYS, timezone=TZ,
        ),
        args=[YahooFinanceNewsCrawler],
        id="yahoo_intraday",
        name="盤中Yahoo新聞",
        misfire_grace_time=300,
        replace_existing=True,
    )

    # 14:00 盤後 - MoneyDJ + 證交所公告
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MoneyDJNewsCrawler],
        id="moneydj_postmarket",
        name="盤後MoneyDJ新聞",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=5, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TWSeAnnouncementCrawler],
        id="twse_announcement",
        name="證交所公告",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    # 16:00 補爬 MOPS（確保今日所有公告都抓到）
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=10, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MOPSNewsCrawler],
        id="mops_postmarket",
        name="盤後MOPS補爬",
        misfire_grace_time=MISFIRE_GRACE,
        replace_existing=True,
    )

    scheduler.start()

    # 印出所有排程
    jobs = scheduler.get_jobs()
    logger.info(f"Scheduler started with {len(jobs)} jobs:")
    for job in jobs:
        logger.info(f"  [{job.id}] {job.name} → next: {job.next_run_time}")

    return scheduler
```

---

### Step 2｜手動觸發支援（給 Admin 後台使用）

```python
# scheduler/manual_trigger.py
from loguru import logger
from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler
from crawlers.news.mops import MOPSNewsCrawler

CRAWLER_MAP = {
    "twse_daily": TWSEDailyQuoteCrawler,
    "tpex_daily": TPEXDailyQuoteCrawler,
    "institutional_twse": InstitutionalCrawler,
    "margin_twse": MarginTradingCrawler,
    "mops": MOPSNewsCrawler,
}


async def trigger_crawler(crawler_id: str) -> dict:
    """手動觸發指定爬蟲（由 Admin API 呼叫）"""
    if crawler_id not in CRAWLER_MAP:
        return {"success": False, "error": f"Unknown crawler: {crawler_id}"}

    crawler_class = CRAWLER_MAP[crawler_id]
    crawler = crawler_class()

    try:
        count = await crawler.run()
        return {"success": True, "count": count, "crawler": crawler_id}
    except Exception as e:
        logger.error(f"Manual trigger {crawler_id} failed: {e}")
        return {"success": False, "error": str(e)}
```

---

## 排程總覽

| Job ID | 名稱 | 時間 | 爬蟲 |
|--------|------|------|------|
| market_index | 大盤指數 | 14:35 週一至五 | MarketIndexCrawler |
| twse_daily | 上市行情 | 14:40 週一至五 | TWSEDailyQuoteCrawler |
| tpex_daily | 上櫃行情 | 14:45 週一至五 | TPEXDailyQuoteCrawler |
| institutional_twse | 上市法人 | 15:30 週一至五 | InstitutionalCrawler |
| institutional_tpex | 上櫃法人 | 15:32 週一至五 | InstitutionalTPEXCrawler |
| margin_twse | 上市融資券 | 16:00 週一至五 | MarginTradingCrawler |
| margin_tpex | 上櫃融資券 | 16:02 週一至五 | MarginTradingTPEXCrawler |
| sector | 類股指數 | 16:05 週一至五 | SectorCrawler |
| cnyes_premarket | 盤前新聞 | 08:00 週一至五 | CnyesNewsCrawler |
| mops_intraday | 盤中MOPS | 09:00~13:45 每15分 | MOPSNewsCrawler |
| cnyes_intraday | 盤中鉅亨 | 09:00~13:30 每30分 | CnyesNewsCrawler |
| yahoo_intraday | 盤中Yahoo | 09:05~13:35 每30分 | YahooFinanceNewsCrawler |
| moneydj_postmarket | 盤後MoneyDJ | 14:00 週一至五 | MoneyDJNewsCrawler |
| twse_announcement | 證交所公告 | 14:05 週一至五 | TWSeAnnouncementCrawler |
| mops_postmarket | 盤後MOPS補爬 | 16:10 週一至五 | MOPSNewsCrawler |

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 排程啟動 | `uv run python main.py` | log 顯示 15 個 jobs + next_run_time |
| 時區正確 | 查看 next_run_time | 顯示台灣時間 |
| 週末不執行 | 週六/日觀察 | 無任何爬蟲觸發 |
| 手動觸發 | `await trigger_crawler("twse_daily")` | 立即執行並回傳 count |
| Graceful shutdown | Ctrl+C | 排程正常停止，無資料遺失 |

---

## 注意事項
- `misfire_grace_time=900`（15 分鐘）：服務重啟後，若錯過的時間在 15 分鐘內，自動補執行
- 盤中新聞爬蟲間隔錯開（:00/:05/:30/:35），避免同時發出大量請求
- `replace_existing=True` 確保重啟後不產生重複 job
- 法人與融資券排程錯開 2 分鐘，避免同時大量寫入 DB


---