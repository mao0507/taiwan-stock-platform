from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from loguru import logger

from crawlers.quote.market_index import MarketIndexCrawler
from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.institutional_tpex import InstitutionalTPEXCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler
from crawlers.quote.margin_tpex import MarginTradingTPEXCrawler
from crawlers.quote.sector import SectorCrawler
from crawlers.quote.broker import BrokerCrawler
from crawlers.fundamental.fundamentals import (
    MonthlyRevenueCrawler, FinancialStatementCrawler, DividendCrawler,
    ValuationCrawler, ExDividendCalendarCrawler, ShareholderDispersionCrawler,
)
from crawlers.fundamental.etf import refresh_all_known_etfs
from crawlers.news.mops import MOPSNewsCrawler
from crawlers.news.cnyes import CnyesNewsCrawler
from crawlers.news.yahoo import YahooFinanceNewsCrawler
from crawlers.news.moneydj import MoneyDJNewsCrawler
from crawlers.news.twse_announcement import TWSeAnnouncementCrawler

TZ = "Asia/Taipei"
WEEKDAYS = "mon-fri"
MISFIRE_GRACE = 900


async def run_crawler(crawler_class: type) -> None:
    crawler = crawler_class()
    try:
        await crawler.run()
    except Exception as e:
        logger.error(f"[Scheduler] {crawler_class.__name__} error: {e}")


async def run_etf_refresh() -> None:
    try:
        await refresh_all_known_etfs()
    except Exception as e:
        logger.error(f"[Scheduler] ETF週更 error: {e}")


async def start_scheduler() -> AsyncIOScheduler:
    scheduler = AsyncIOScheduler(timezone=TZ)

    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=15, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarketIndexCrawler], id="market_index", name="大盤指數",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=40, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TWSEDailyQuoteCrawler], id="twse_daily", name="上市每日行情",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=45, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TPEXDailyQuoteCrawler], id="tpex_daily", name="上櫃每日行情",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=30, day_of_week=WEEKDAYS, timezone=TZ),
        args=[InstitutionalCrawler], id="institutional_twse", name="上市三大法人",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=32, day_of_week=WEEKDAYS, timezone=TZ),
        args=[InstitutionalTPEXCrawler], id="institutional_tpex", name="上櫃三大法人",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    # 融資融券：TWSE 近期常在 17:30 尚未公布（實測需等到 20:58 後才 OK），
    # 故排程延後至 20:30，並於 22:30 補跑一次（upsert 冪等，重複執行安全）。
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=20, minute=30, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingCrawler], id="margin_twse", name="上市融資融券",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=22, minute=30, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingCrawler], id="margin_twse_retry", name="上市融資融券(補跑)",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=20, minute=35, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingTPEXCrawler], id="margin_tpex", name="上櫃融資融券",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=22, minute=35, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MarginTradingTPEXCrawler], id="margin_tpex_retry", name="上櫃融資融券(補跑)",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=5, day_of_week=WEEKDAYS, timezone=TZ),
        args=[SectorCrawler], id="sector", name="類股指數",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=18, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[BrokerCrawler], id="broker", name="券商分點進出",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    # ── 基本面 ──
    scheduler.add_job(
        run_crawler, CronTrigger(hour=15, minute=30, day_of_week=WEEKDAYS, timezone=TZ),
        args=[ValuationCrawler], id="valuation", name="個股估值(PE/PB)",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler, CronTrigger(hour=16, minute=20, day_of_week=WEEKDAYS, timezone=TZ),
        args=[ExDividendCalendarCrawler], id="exdividend", name="除權息行事曆",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler, CronTrigger(hour=10, minute=0, day="1-12", timezone=TZ),
        args=[MonthlyRevenueCrawler], id="revenue", name="月營收",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler, CronTrigger(hour=20, minute=0, day_of_week="sat", timezone=TZ),
        args=[FinancialStatementCrawler], id="financials", name="財報EPS",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler, CronTrigger(hour=20, minute=10, day_of_week="sat", timezone=TZ),
        args=[DividendCrawler], id="dividend", name="股利",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler, CronTrigger(hour=21, minute=0, day_of_week="sat", timezone=TZ),
        args=[ShareholderDispersionCrawler], id="holders", name="大戶持股",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_etf_refresh, CronTrigger(hour=21, minute=30, day_of_week="sun", timezone=TZ),
        id="etf_bulk_refresh", name="ETF成分股週更",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=8, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[CnyesNewsCrawler], id="cnyes_premarket", name="盤前鉅亨新聞",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour="9-13", minute="0,15,30,45", day_of_week=WEEKDAYS, timezone=TZ),
        args=[MOPSNewsCrawler], id="mops_intraday", name="盤中MOPS",
        misfire_grace_time=300, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour="9-13", minute="0,30", day_of_week=WEEKDAYS, timezone=TZ),
        args=[CnyesNewsCrawler], id="cnyes_intraday", name="盤中鉅亨新聞",
        misfire_grace_time=300, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour="9-13", minute="5,35", day_of_week=WEEKDAYS, timezone=TZ),
        args=[YahooFinanceNewsCrawler], id="yahoo_intraday", name="盤中Yahoo新聞",
        misfire_grace_time=300, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=0, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MoneyDJNewsCrawler], id="moneydj_postmarket", name="盤後MoneyDJ新聞",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=14, minute=5, day_of_week=WEEKDAYS, timezone=TZ),
        args=[TWSeAnnouncementCrawler], id="twse_announcement", name="證交所公告",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )
    scheduler.add_job(
        run_crawler,
        CronTrigger(hour=16, minute=10, day_of_week=WEEKDAYS, timezone=TZ),
        args=[MOPSNewsCrawler], id="mops_postmarket", name="盤後MOPS補爬",
        misfire_grace_time=MISFIRE_GRACE, replace_existing=True,
    )

    scheduler.start()

    jobs = scheduler.get_jobs()
    logger.info(f"Scheduler started with {len(jobs)} jobs:")
    for job in jobs:
        logger.info(f"  [{job.id}] {job.name} → next: {job.next_run_time}")

    return scheduler
