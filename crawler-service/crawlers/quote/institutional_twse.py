from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class InstitutionalCrawler(BaseCrawler):
    crawler_name = "InstitutionalCrawler"
    referer_url = "https://www.twse.com.tw/"
    BASE_URL = "https://www.twse.com.tw/rwd/zh/fund/T86"

    async def crawl(self) -> int:
        today = self.target_date.strftime("%Y%m%d")
        data = await self._fetch_json(
            self.BASE_URL,
            params={"date": today, "selectType": "ALLBUT0999"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat={data.get('stat')}")
            return 0

        records = []
        for row in data.get("data", []):
            record = self._parse_row(row, self.target_date)
            if record:
                records.append(record)

        count = await DataWriter.write_institutional(records)
        await publisher.publish_done(self.crawler_name, self.target_date, count)
        logger.info(f"[{self.crawler_name}] {count} records written")
        return count

    def _parse_row(self, row: list, trade_date: date) -> dict | None:
        if len(row) < 12:
            return None

        stock_id = DataCleaner.normalize_stock_id(str(row[0]))
        if not stock_id.isdigit():
            return None

        def to_int(v: str) -> int:
            n = DataCleaner.parse_numeric(v)
            return int(n * 1000) if n else 0  # TWSE 單位千元 → 元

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
