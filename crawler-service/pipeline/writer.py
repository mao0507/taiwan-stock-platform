from loguru import logger
from db.connection import get_session
from db.models import (
    DailyQuoteModel,
    MarketIndexModel,
    InstitutionalTradingModel,
    MarginTradingModel,
    SectorPerformanceModel,
    StockModel,
)
from db.repository import bulk_upsert


class DataWriter:
    @staticmethod
    async def write_daily_quotes(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(session, DailyQuoteModel, records, ["stock_id", "date"])
        logger.debug(f"[Writer] daily_quotes: {count} records upserted")
        return count

    @staticmethod
    async def write_market_index(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(session, MarketIndexModel, records, ["date"])
        logger.debug(f"[Writer] market_index: {count} records upserted")
        return count

    @staticmethod
    async def write_institutional(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(session, InstitutionalTradingModel, records, ["stock_id", "date"])
        logger.debug(f"[Writer] institutional_trading: {count} records upserted")
        return count

    @staticmethod
    async def write_margin(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(session, MarginTradingModel, records, ["stock_id", "date"])
        logger.debug(f"[Writer] margin_trading: {count} records upserted")
        return count

    @staticmethod
    async def write_sector(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(session, SectorPerformanceModel, records, ["sector_name", "date"])
        logger.debug(f"[Writer] sector_performance: {count} records upserted")
        return count

    @staticmethod
    async def upsert_stocks(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(session, StockModel, records, ["id"])
        logger.debug(f"[Writer] stocks: {count} records upserted")
        return count
