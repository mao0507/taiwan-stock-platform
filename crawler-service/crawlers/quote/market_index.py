from datetime import date
from loguru import logger
from crawlers.base.base_crawler import BaseCrawler
from pipeline.cleaner import DataCleaner
from pipeline.writer import DataWriter
from pipeline.redis_publisher import publisher


class MarketIndexCrawler(BaseCrawler):
    crawler_name = "MarketIndexCrawler"
    referer_url = "https://www.twse.com.tw/"

    async def crawl(self) -> int:
        today = self.target_date.strftime("%Y%m%d")
        data = await self._fetch_json(
            "https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX",
            params={"date": today, "type": "MS"},
        )

        if data.get("stat") != "OK":
            logger.warning(f"[{self.crawler_name}] stat not OK: {data.get('stat')}")
            return 0

        record = self._parse_taiex(data.get("tables", []))
        if not record:
            logger.warning(f"[{self.crawler_name}] TAIEX row not found")
            return 0

        count = await DataWriter.write_market_index([record])
        await publisher.publish_done(self.crawler_name, self.target_date, count)
        return count

    def _parse_taiex(self, tables: list) -> dict | None:
        for table in tables:
            for row in table.get("data", []):
                if len(row) >= 4 and "加權" in str(row[0]):
                    try:
                        return {
                            "date": self.target_date,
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
                    except Exception as e:
                        logger.warning(f"Parse TAIEX row error: {e}")
        return None
