import asyncio
import json

import redis.asyncio as aioredis
from loguru import logger

from config import settings
from crawlers.quote.market_index import MarketIndexCrawler
from crawlers.quote.twse_daily import TWSEDailyQuoteCrawler
from crawlers.quote.tpex_daily import TPEXDailyQuoteCrawler
from crawlers.quote.institutional_twse import InstitutionalCrawler
from crawlers.quote.institutional_tpex import InstitutionalTPEXCrawler
from crawlers.quote.margin_twse import MarginTradingCrawler
from crawlers.quote.margin_tpex import MarginTradingTPEXCrawler
from crawlers.quote.sector import SectorCrawler
from crawlers.quote.broker import BrokerCrawler
from crawlers.news.mops import MOPSNewsCrawler
from crawlers.news.cnyes import CnyesNewsCrawler
from crawlers.news.yahoo import YahooFinanceNewsCrawler
from crawlers.news.moneydj import MoneyDJNewsCrawler
from crawlers.news.twse_announcement import TWSeAnnouncementCrawler

TRIGGERABLE_CRAWLERS: dict[str, type] = {
    c.__name__: c
    for c in [
        MarketIndexCrawler, TWSEDailyQuoteCrawler, TPEXDailyQuoteCrawler,
        InstitutionalCrawler, InstitutionalTPEXCrawler, MarginTradingCrawler,
        MarginTradingTPEXCrawler, SectorCrawler, BrokerCrawler, MOPSNewsCrawler,
        CnyesNewsCrawler, YahooFinanceNewsCrawler, MoneyDJNewsCrawler,
        TWSeAnnouncementCrawler,
    ]
}

CHANNEL = "crawler:trigger"


async def listen_for_triggers() -> None:
    redis = await aioredis.from_url(settings.redis_url, decode_responses=True)
    pubsub = redis.pubsub()
    await pubsub.subscribe(CHANNEL)
    logger.info(f"[Trigger] Listening on {CHANNEL}")

    # pubsub.listen() raises redis.exceptions.TimeoutError after a period of
    # silence on the connection's socket timeout, killing the task. Poll with
    # get_message() instead so idle gaps don't crash the listener.
    while True:
        try:
            message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=5.0)
            if message is not None:
                await _handle_trigger(redis, message["data"])
        except Exception:
            logger.exception("[Trigger] Listener iteration failed, continuing")
            await asyncio.sleep(1)


async def _handle_trigger(redis: aioredis.Redis, raw: str) -> None:
    try:
        payload = json.loads(raw)
        request_id = payload["requestId"]
        crawler_name = payload["crawlerName"]
    except (KeyError, json.JSONDecodeError) as e:
        logger.warning(f"[Trigger] Bad payload: {raw} ({e})")
        return

    response_channel = f"crawler:trigger:response:{request_id}"
    crawler_class = TRIGGERABLE_CRAWLERS.get(crawler_name)

    if not crawler_class:
        await redis.publish(response_channel, json.dumps({"error": f"未知的 crawler: {crawler_name}"}))
        return

    logger.info(f"[Trigger] Manually triggering {crawler_name}")
    try:
        count = await crawler_class().run()
        await redis.publish(response_channel, json.dumps({"count": count}))
    except Exception as e:
        await redis.publish(response_channel, json.dumps({"error": str(e)[:500]}))
