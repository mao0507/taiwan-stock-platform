import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { CrawlerLogEntity } from '@/common/database/entities/crawler-log.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { MarketIndexEntity } from '@/common/database/entities/market-index.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { SectorPerformanceEntity } from '@/common/database/entities/sector-performance.entity';
import { NewsEntity } from '@/common/database/entities/news.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CrawlerLogEntity,
      DailyQuoteEntity,
      MarketIndexEntity,
      InstitutionalTradingEntity,
      MarginTradingEntity,
      SectorPerformanceEntity,
      NewsEntity,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
