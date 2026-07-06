import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BrokerController } from './broker.controller';
import { BrokerService } from './broker.service';
import { BrokerTradingEntity } from '@/common/database/entities/broker-trading.entity';
import { BrokerTradingDetailEntity } from '@/common/database/entities/broker-trading-detail.entity';
import { BrokerGroupTagEntity } from '@/common/database/entities/broker-group-tag.entity';
import { StockEntity } from '@/common/database/entities/stock.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BrokerTradingEntity, BrokerTradingDetailEntity, BrokerGroupTagEntity, StockEntity,
    ]),
  ],
  controllers: [BrokerController],
  providers: [BrokerService],
})
export class BrokerModule {}
