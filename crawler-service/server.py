"""內部 HTTP 服務：分點即時爬取（on-demand）。

stock-api-service 在查無某股分點資料時呼叫此端點，當下即時爬 BSR 那一檔。
僅供內部呼叫（Docker 網路），用 X-Internal-Key 驗證。
"""

import asyncio
from datetime import date

from aiohttp import web
from loguru import logger
from sqlalchemy import text

from config import settings
from crawlers.quote.broker import BrokerCrawler
from crawlers.fundamental.finmind import fetch_stock_history
from crawlers.fundamental.etf import fetch_etf_holdings
from db.connection import get_session

# 同股去重：避免多個請求同時爬同一檔
_locks: dict[str, asyncio.Lock] = {}


async def _latest_trading_day() -> date:
    """最近交易日（以 daily_quotes 為準）。BSR 回傳的是最近收盤資料，
    用此日期寫入避免在週末/盤前把資料標成今天。"""
    async with get_session() as session:
        r = await session.execute(text("SELECT MAX(date) FROM daily_quotes"))
        d = r.scalar()
    return d or date.today()


async def handle_crawl_broker(request: web.Request) -> web.Response:
    if request.headers.get("X-Internal-Key") != settings.internal_key:
        return web.json_response({"error": "unauthorized"}, status=401)

    stock_id = request.query.get("stockId", "").strip()
    if not stock_id.isdigit():
        return web.json_response({"error": "invalid stockId"}, status=400)

    lock = _locks.setdefault(stock_id, asyncio.Lock())
    async with lock:
        crawler = BrokerCrawler()
        crawler.set_target_date(await _latest_trading_day())
        try:
            count = await crawler._crawl_one(stock_id)
            logger.info(f"[OnDemand] {stock_id}: {count} 分點")
            return web.json_response({"stockId": stock_id, "count": count})
        except Exception as e:
            logger.warning(f"[OnDemand] {stock_id} 失敗: {e}")
            return web.json_response({"stockId": stock_id, "error": str(e)}, status=502)


_fund_locks: dict[str, asyncio.Lock] = {}


async def handle_crawl_fundamentals(request: web.Request) -> web.Response:
    if request.headers.get("X-Internal-Key") != settings.internal_key:
        return web.json_response({"error": "unauthorized"}, status=401)
    stock_id = request.query.get("stockId", "").strip()
    if not stock_id.isdigit():
        return web.json_response({"error": "invalid stockId"}, status=400)
    lock = _fund_locks.setdefault(stock_id, asyncio.Lock())
    async with lock:
        try:
            out = await fetch_stock_history(stock_id)
            return web.json_response({"stockId": stock_id, **out})
        except Exception as e:
            logger.warning(f"[OnDemandFund] {stock_id} 失敗: {e}")
            return web.json_response({"stockId": stock_id, "error": str(e)}, status=502)


async def handle_crawl_etf(request: web.Request) -> web.Response:
    if request.headers.get("X-Internal-Key") != settings.internal_key:
        return web.json_response({"error": "unauthorized"}, status=401)
    etf_id = request.query.get("etfId", "").strip()
    if not etf_id:
        return web.json_response({"error": "invalid etfId"}, status=400)
    lock = _fund_locks.setdefault(f"etf:{etf_id}", asyncio.Lock())
    async with lock:
        try:
            count = await fetch_etf_holdings(etf_id)
            return web.json_response({"etfId": etf_id, "count": count})
        except Exception as e:
            logger.warning(f"[OnDemandETF] {etf_id} 失敗: {e}")
            return web.json_response({"etfId": etf_id, "error": str(e)}, status=502)


def make_app() -> web.Application:
    app = web.Application()
    app.router.add_post("/internal/crawl-broker", handle_crawl_broker)
    app.router.add_post("/internal/crawl-fundamentals", handle_crawl_fundamentals)
    app.router.add_post("/internal/crawl-etf", handle_crawl_etf)
    app.router.add_get("/health", lambda _: web.json_response({"ok": True}))
    return app


async def start_server() -> web.AppRunner:
    runner = web.AppRunner(make_app())
    await runner.setup()
    site = web.TCPSite(runner, "0.0.0.0", settings.internal_port)
    await site.start()
    logger.info(f"Internal HTTP server on :{settings.internal_port}")
    return runner
