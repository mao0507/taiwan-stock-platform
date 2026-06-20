from datetime import datetime, date
from loguru import logger
from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from db.models import NewsSourceEnum, NewsCategoryEnum


class MOPSNewsCrawler(BaseNewsCrawler):
    crawler_name = "MOPSNewsCrawler"
    referer_url = "https://mops.twse.com.tw/"
    BASE_URL = "https://mops.twse.com.tw/mops/web/ajax_t05sr010_1"

    CATEGORY_MAP = {
        "財務報告": NewsCategoryEnum.MAJOR,
        "財報": NewsCategoryEnum.MAJOR,
        "董事會": NewsCategoryEnum.MAJOR,
        "法說會": NewsCategoryEnum.ANALYST,
        "停止": NewsCategoryEnum.OFFICIAL,
        "恢復": NewsCategoryEnum.OFFICIAL,
        "變更": NewsCategoryEnum.OFFICIAL,
    }

    async def fetch_news_list(self) -> list[dict]:
        today = self.target_date.strftime("%Y%m%d")
        try:
            data = await self._fetch_json(
                self.BASE_URL,
                params={
                    "encodeURIComponent": "1",
                    "step": "1",
                    "TYPEK": "all",
                    "off": "1",
                    "firstin": "1",
                    "date": today,
                    "id": "",
                    "key": "",
                },
            )
            return data if isinstance(data, list) else data.get("data", [])
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] fetch failed: {e}")
            return []

    async def parse_news_item(self, raw: dict) -> NewsItem | None:
        try:
            stock_id = str(raw.get("公司代號", "")).strip()
            company = str(raw.get("公司名稱", "")).strip()
            title = str(raw.get("主旨", "")).strip()
            date_str = str(raw.get("發言日期", "")).strip()
            time_str = str(raw.get("發言時間", "00:00:00")).strip()
            seq = str(raw.get("序號", "")).strip()

            if not title or not stock_id:
                return None

            from pipeline.cleaner import DataCleaner
            d = DataCleaner.parse_tw_date(date_str)
            if not d:
                return None

            try:
                published_at = datetime.combine(
                    d,
                    datetime.strptime(time_str, "%H:%M:%S").time(),
                )
            except ValueError:
                published_at = datetime.combine(d, datetime.min.time())

            url = f"https://mops.twse.com.tw/mops/web/t05sr010_1?seq={seq}&date={date_str}"

            category = NewsCategoryEnum.MAJOR
            for keyword, cat in self.CATEGORY_MAP.items():
                if keyword in title:
                    category = cat
                    break

            return NewsItem(
                title=f"【{company}】{title}",
                url=url,
                source=NewsSourceEnum.MOPS,
                category=category,
                published_at=published_at,
                is_mops_permanent=True,
                related_stock_ids=[stock_id] if stock_id.isdigit() else [],
            )
        except Exception as e:
            logger.warning(f"[{self.crawler_name}] parse error: {e}, raw={raw}")
            return None
