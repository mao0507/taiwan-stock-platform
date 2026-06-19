import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StocksController } from './stocks.controller';
import { StocksService } from './stocks.service';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { NewsEntity } from '@/common/database/entities/news.entity';
import { NewsStockRelationEntity } from '@/common/database/entities/news-stock-relation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StockEntity, DailyQuoteEntity,
      InstitutionalTradingEntity, MarginTradingEntity,
      NewsEntity, NewsStockRelationEntity,
    ]),
  ],
  controllers: [StocksController],
  providers: [StocksService],
  exports: [StocksService],
})
export class StocksModule {}
