import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MarginController } from './margin.controller';
import { MarginService } from './margin.service';
import { MarginTradingEntity } from '@/common/database/entities/margin-trading.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';

@Module({
  imports: [TypeOrmModule.forFeature([MarginTradingEntity, StockEntity, DailyQuoteEntity])],
  controllers: [MarginController],
  providers: [MarginService],
})
export class MarginModule {}
