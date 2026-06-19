from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from db.models import NewsSourceEnum, NewsCategoryEnum


class MoneyDJNewsCrawler(BaseNewsCrawler):
    """MoneyDJ 台股新聞爬蟲。盤後 14:00 執行一次。"""

    crawler_name = "MoneyDJNewsCrawler"
    referer_url = "https://www.moneydj.com/"
    BASE_URL = "https://www.moneydj.com/KMDJ/News/NewsCategory.aspx"

    async def fetch_news_list(self) -> list:
        return []

    async def parse_news_item(self, raw) -> NewsItem | None:
        return None
