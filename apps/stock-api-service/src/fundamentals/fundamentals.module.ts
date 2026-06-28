import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FundamentalsController } from './fundamentals.controller';
import { FundamentalsService } from './fundamentals.service';
import { CalendarController } from './calendar.controller';
import { CalendarService } from './calendar.service';
import { MonthlyRevenueEntity } from '@/common/database/entities/monthly-revenue.entity';
import { FinancialStatementEntity } from '@/common/database/entities/financial-statement.entity';
import { DividendEntity } from '@/common/database/entities/dividend.entity';
import { ValuationEntity } from '@/common/database/entities/valuation.entity';
import { ShareholderDispersionEntity } from '@/common/database/entities/shareholder-dispersion.entity';
import { ExDividendCalendarEntity } from '@/common/database/entities/ex-dividend-calendar.entity';
import { DailyQuoteEntity } from '@/common/database/entities/daily-quote.entity';
import { ETFHoldingEntity } from '@/common/database/entities/etf-holding.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MonthlyRevenueEntity, FinancialStatementEntity, DividendEntity,
      ValuationEntity, ShareholderDispersionEntity, ExDividendCalendarEntity,
      DailyQuoteEntity, ETFHoldingEntity,
    ]),
  ],
  controllers: [FundamentalsController, CalendarController],
  providers: [FundamentalsService, CalendarService],
})
export class FundamentalsModule {}
