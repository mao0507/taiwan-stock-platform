from crawlers.base.base_news_crawler import BaseNewsCrawler, NewsItem
from db.models import NewsSourceEnum, NewsCategoryEnum


class TWSeAnnouncementCrawler(BaseNewsCrawler):
    """證交所公告爬蟲（停復牌、變更交易方式）。盤後 14:00 執行一次。"""

    crawler_name = "TWSeAnnouncementCrawler"
    referer_url = "https://www.twse.com.tw/"

    async def fetch_news_list(self) -> list:
        return []

    async def parse_news_item(self, raw) -> NewsItem | None:
        return None
