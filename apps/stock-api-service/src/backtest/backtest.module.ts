import { Module } from '@nestjs/common';
import { BacktestController } from './backtest.controller';
import { BacktestService } from './backtest.service';
import { StocksModule } from '@/stocks/stocks.module';

@Module({
  imports: [StocksModule],
  controllers: [BacktestController],
  providers: [BacktestService],
})
export class BacktestModule {}
