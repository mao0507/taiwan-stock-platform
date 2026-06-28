from loguru import logger
from db.connection import get_session
from db.models import (
    BrokerTradingModel,
    BrokerTradingDetailModel,
    MonthlyRevenueModel,
    FinancialStatementModel,
    DividendModel,
    ValuationModel,
    ShareholderDispersionModel,
    ExDividendCalendarModel,
    ETFHoldingModel,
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
    async def write_broker(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session, BrokerTradingModel, records, ["date", "stock_id", "broker_name"]
            )
        logger.debug(f"[Writer] broker_trading: {count} records upserted")
        return count

    @staticmethod
    async def write_broker_detail(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(
                session, BrokerTradingDetailModel, records,
                ["date", "stock_id", "broker_name", "price"],
            )
        logger.debug(f"[Writer] broker_trading_detail: {count} records upserted")
        return count

    @staticmethod
    async def write_monthly_revenue(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            return await bulk_upsert(session, MonthlyRevenueModel, records, ["stock_id", "year_month"])

    @staticmethod
    async def write_financials(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            return await bulk_upsert(session, FinancialStatementModel, records, ["stock_id", "year", "quarter"])

    @staticmethod
    async def write_dividends(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            return await bulk_upsert(session, DividendModel, records, ["stock_id", "dividend_year", "period"])

    @staticmethod
    async def write_valuations(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            return await bulk_upsert(session, ValuationModel, records, ["date", "stock_id"])

    @staticmethod
    async def write_dispersion(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            return await bulk_upsert(session, ShareholderDispersionModel, records, ["date", "stock_id"])

    @staticmethod
    async def write_ex_dividend(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            return await bulk_upsert(session, ExDividendCalendarModel, records, ["ex_date", "stock_id"])

    @staticmethod
    async def write_etf_holdings(etf_id: str, records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            # 先清舊持股再寫（成分會變動）
            from sqlalchemy import text
            await session.execute(
                text("DELETE FROM etf_holdings WHERE etf_id = :e"), {"e": etf_id}
            )
            count = await bulk_upsert(session, ETFHoldingModel, records, ["etf_id", "stock_id"])
        return count

    @staticmethod
    async def upsert_stocks(records: list[dict]) -> int:
        if not records:
            return 0
        async with get_session() as session:
            count = await bulk_upsert(session, StockModel, records, ["id"])
        logger.debug(f"[Writer] stocks: {count} records upserted")
        return count
