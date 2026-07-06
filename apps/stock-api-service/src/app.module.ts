import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '@/common/database/database.module';
import { RedisModule } from '@/common/redis/redis.module';
import { MarketModule } from '@/market/market.module';
import { StocksModule } from '@/stocks/stocks.module';
import { InstitutionalModule } from '@/institutional/institutional.module';
import { MarginModule } from '@/margin/margin.module';
import { BrokerModule } from '@/broker/broker.module';
import { FundamentalsModule } from '@/fundamentals/fundamentals.module';
import { ScoreModule } from '@/score/score.module';
import { BacktestModule } from '@/backtest/backtest.module';
import { ScreenerModule } from '@/screener/screener.module';
import { NewsModule } from '@/news/news.module';
import { AdminModule } from '@/admin/admin.module';
import { HealthController } from '@/common/health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),
    DatabaseModule,
    RedisModule,
    MarketModule,
    StocksModule,
    InstitutionalModule,
    MarginModule,
    BrokerModule,
    FundamentalsModule,
    ScoreModule,
    BacktestModule,
    ScreenerModule,
    NewsModule,
    AdminModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
