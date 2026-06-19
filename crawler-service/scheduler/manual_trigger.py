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
