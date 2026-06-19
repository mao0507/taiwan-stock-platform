import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { RedisService } from './redis.service';

interface CrawlerDoneMessage {
  date: string;
  count: number;
  timestamp: number;
  crawler: string;
}

const CRAWLER_CACHE_MAP: Record<string, string[]> = {
  MarketIndexCrawler: ['/api/market/overview*', '/api/market/history*'],
  TWSEDailyQuoteCrawler: ['/api/stocks*', '/api/market/overview*'],
  TPEXDailyQuoteCrawler: ['/api/stocks*'],
  InstitutionalCrawler: ['/api/institutional*', '/api/stocks*'],
  MarginTradingCrawler: ['/api/margin*', '/api/stocks*'],
  SectorCrawler: ['/api/market/heatmap*'],
  MOPSNewsCrawler: ['/api/news*', '/api/stocks*'],
  CnyesNewsCrawler: ['/api/news/latest*'],
};

@Injectable()
export class CrawlerCacheInvalidator implements OnModuleInit {
  private readonly logger = new Logger(CrawlerCacheInvalidator.name);

  constructor(private redis: RedisService) {}

  onModuleInit() {
    this.redis.subscribe('crawler:done:*', async (raw) => {
      try {
        const msg: CrawlerDoneMessage = JSON.parse(raw);
        this.logger.log(`Crawler done: ${raw}`);
        const patterns = CRAWLER_CACHE_MAP[msg.crawler] ?? [];
        for (const pattern of patterns) {
          await this.redis.delPattern(pattern);
          this.logger.debug(`Cache cleared: ${pattern}`);
        }
      } catch (err) {
        this.logger.warn('Failed to process crawler done message', err);
      }
    });
  }
}
