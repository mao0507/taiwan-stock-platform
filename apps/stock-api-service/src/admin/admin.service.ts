import { Injectable, BadGatewayException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { CrawlerLogEntity } from '@/common/database/entities/crawler-log.entity';
import { RedisService } from '@/common/redis/redis.service';

const TRIGGER_TIMEOUT_MS = 120_000;

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(CrawlerLogEntity)
    private readonly crawlerLogRepo: Repository<CrawlerLogEntity>,
    private readonly redis: RedisService,
  ) {}

  async getCrawlerLogs(limit: number): Promise<CrawlerLogEntity[]> {
    return this.crawlerLogRepo.find({
      order: { runAt: 'DESC' },
      take: limit,
    });
  }

  async triggerCrawler(crawlerName: string): Promise<{ count: number }> {
    const requestId = randomUUID();
    const responseChannel = `crawler:trigger:response:${requestId}`;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new BadGatewayException('觸發逾時，crawler 可能仍在背景執行'));
      }, TRIGGER_TIMEOUT_MS);

      this.redis.subscribe(responseChannel, (message) => {
        clearTimeout(timer);
        try {
          const data = JSON.parse(message) as { count?: number; error?: string };
          if (data.error) {
            reject(new BadGatewayException(data.error));
          } else {
            resolve({ count: data.count ?? 0 });
          }
        } catch {
          reject(new BadGatewayException('crawler 回應格式錯誤'));
        }
      });

      this.redis
        .getClient()
        .publish('crawler:trigger', JSON.stringify({ requestId, crawlerName }));
    });
  }
}
