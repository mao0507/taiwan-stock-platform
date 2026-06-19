import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MarketController } from './market.controller';
import { MarketService } from './market.service';
import { MarketIndexEntity } from '@/common/database/entities/market-index.entity';
import { SectorPerformanceEntity } from '@/common/database/entities/sector-performance.entity';

@Module({
  imports: [TypeOrmModule.forFeature([MarketIndexEntity, SectorPerformanceEntity])],
  controllers: [MarketController],
  providers: [MarketService],
})
export class MarketModule {}
