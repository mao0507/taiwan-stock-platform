from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class InstitutionalTPEXCrawler(BaseCrawler):
    crawler_name = "InstitutionalTPEXCrawler"
    referer_url = "https://www.tpex.org.tw/"
    BASE_URL = "https://www.tpex.org.tw/web/stock/3insti/daily_trade/3itrade_print.php"

    async def crawl(self) -> int:
        today = self.target_date
        tw_date = f"{today.year - 1911}/{today.month:02d}/{today.day:02d}"

        data = await self._fetch_json(
            self.BASE_URL,
            params={"d": tw_date, "se": "EW", "t": "D", "l": "zh-tw"},
        )

        if not data.get("iTotalRecords"):
            logger.warning(f"[{self.crawler_name}] no records")
            return 0

        records = []
        for row in data.get("aaData", []):
            record = self._parse_row(row, today)
            if record:
                records.append(record)

        count = await DataWriter.write_institutional(records)
        await publisher.publish_done(self.crawler_name, today, count)
        logger.info(f"[{self.crawler_name}] {count} records written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        if len(row) < 11:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        if not stock_id.isdigit():
            return None

        def to_int(v: str) -> int:
            n = DataCleaner.parse_numeric(v)
            return int(n * 1000) if n else 0  # TPEX 單位千元 → 元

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
