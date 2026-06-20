import { Injectable, BadGatewayException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { CrawlerLogEntity } from '@/common/database/entities/crawler-log.entity';
import { RedisService } from '@/common/redis/redis.service';
import { CrawlerLogQueryDto, PaginatedCrawlerLogDto } from './dto/crawler-log.dto';

const TRIGGER_TIMEOUT_MS = 120_000;

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(CrawlerLogEntity)
    private readonly crawlerLogRepo: Repository<CrawlerLogEntity>,
    private readonly redis: RedisService,
  ) {}

  async getCrawlerLogs(query: CrawlerLogQueryDto): Promise<PaginatedCrawlerLogDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    let qb = this.crawlerLogRepo.createQueryBuilder('l').orderBy('l.runAt', 'DESC');

    if (query.crawlerName) qb = qb.andWhere('l.crawlerName = :crawlerName', { crawlerName: query.crawlerName });
    if (query.status) qb = qb.andWhere('l.status = :status', { status: query.status });
    if (query.from) qb = qb.andWhere('l.runAt >= :from', { from: query.from });
    if (query.to) qb = qb.andWhere('l.runAt <= :to', { to: query.to });

    const [items, total] = await qb
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return { items, total, page, pageSize };
  }

  async triggerCrawler(crawlerName: string): Promise<{ count: number }> {
    const requestId = randomUUID();
    const responseChannel = `crawler:trigger:response:${requestId}`;
    const subscriber = this.redis.getClient().duplicate();

    try {
      return await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new BadGatewayException('觸發逾時，crawler 可能仍在背景執行'));
        }, TRIGGER_TIMEOUT_MS);

        subscriber.subscribe(responseChannel, (err) => {
          if (err) {
            clearTimeout(timer);
            reject(new BadGatewayException('無法訂閱 crawler 回應頻道'));
          }
        });

        subscriber.on('message', (_channel, message) => {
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
    } finally {
      subscriber.disconnect();
    }
  }
}
