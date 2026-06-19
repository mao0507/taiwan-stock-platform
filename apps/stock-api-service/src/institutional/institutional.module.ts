import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstitutionalController } from './institutional.controller';
import { InstitutionalService } from './institutional.service';
import { InstitutionalTradingEntity } from '@/common/database/entities/institutional-trading.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';

@Module({
  imports: [TypeOrmModule.forFeature([InstitutionalTradingEntity, StockEntity, DailyQuoteEntity])],
  controllers: [InstitutionalController],
  providers: [InstitutionalService],
})
export class InstitutionalModule {}
