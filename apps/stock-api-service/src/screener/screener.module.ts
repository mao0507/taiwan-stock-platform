import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScreenerController } from './screener.controller';
import { ScreenerService } from './screener.service';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DailyQuoteEntity, StockEntity,
      InstitutionalTradingEntity, MarginTradingEntity,
    ]),
  ],
  controllers: [ScreenerController],
  providers: [ScreenerService],
})
export class ScreenerModule {}
