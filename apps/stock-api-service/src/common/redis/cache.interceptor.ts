import {
  Injectable, NestInterceptor, ExecutionContext,
  CallHandler, Logger,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { RedisService } from './redis.service';

const TTL_MAP: Record<string, number> = {
  '/api/market/overview': 3600,
  '/api/market/heatmap': 1800,
  '/api/market/history': 3600,
  '/api/stocks': 600,
  '/api/institutional': 1800,
  '/api/margin': 1800,
  '/api/news/latest': 300,
  '/api/news/mops': 600,
};

function getTTL(path: string): number {
  for (const [prefix, ttl] of Object.entries(TTL_MAP)) {
    if (path.startsWith(prefix)) return ttl;
  }
  return 300;
}

@Injectable()
export class HttpCacheInterceptor implements NestInterceptor {
  private readonly logger = new Logger(HttpCacheInterceptor.name);

  constructor(private redis: RedisService) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    const req = context.switchToHttp().getRequest();

    if (req.method !== 'GET') return next.handle();

    const cacheKey = this.buildKey(req);
    const ttl = getTTL(req.path);

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return of(JSON.parse(cached));
      }
    } catch (err) {
      this.logger.warn(`Cache GET failed for ${cacheKey}`, err);
    }

    return next.handle().pipe(
      tap(async (response) => {
        try {
          await this.redis.set(cacheKey, JSON.stringify(response), ttl);
          this.logger.debug(`Cache SET: ${cacheKey} (TTL: ${ttl}s)`);
        } catch (err) {
          this.logger.warn(`Cache SET failed for ${cacheKey}`, err);
        }
      }),
    );
  }

  private buildKey(req: { path: string; query: Record<string, string> }): string {
    const query = new URLSearchParams(req.query as Record<string, string>).toString();
    return query ? `${req.path}?${query}` : req.path;
  }
}
