import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';
import { HttpCacheInterceptor } from './cache.interceptor';
import { CrawlerCacheInvalidator } from './crawler-cache-invalidator.service';

@Global()
@Module({
  providers: [RedisService, HttpCacheInterceptor, CrawlerCacheInvalidator],
  exports: [RedisService, HttpCacheInterceptor],
})
export class RedisModule {}
