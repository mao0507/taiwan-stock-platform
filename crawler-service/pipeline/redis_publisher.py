import json
from datetime import date, datetime

import redis.asyncio as aioredis
from loguru import logger

from config import settings


class RedisPublisher:
    def __init__(self) -> None:
        self._redis: aioredis.Redis | None = None

    async def connect(self) -> None:
        self._redis = await aioredis.from_url(
            settings.redis_url,
            encoding="utf-8",
            decode_responses=True,
        )

    async def disconnect(self) -> None:
        if self._redis:
            await self._redis.aclose()

    async def publish_done(
        self,
        crawler_name: str,
        crawl_date: date | None = None,
        count: int = 0,
    ) -> None:
        if not self._redis:
            logger.warning("RedisPublisher not connected, skip publish")
            return

        channel = f"crawler:done:{crawler_name}"
        message = json.dumps({
            "crawler": crawler_name,
            "date": str(crawl_date or date.today()),
            "count": count,
            "timestamp": int(datetime.now().timestamp()),
        })

        try:
            await self._redis.publish(channel, message)
            logger.debug(f"[Redis] Published to {channel}: {message}")
        except Exception as e:
            logger.warning(f"[Redis] Publish failed: {e}")


publisher = RedisPublisher()
