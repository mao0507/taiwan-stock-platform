import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('broker_trading_detail')
@Index(['stockId', 'date'])
export class BrokerTradingDetailEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @PrimaryColumn({ type: 'varchar', length: 60, name: 'broker_name' })
  brokerName: string;

  @PrimaryColumn({ type: 'numeric', precision: 12, scale: 2 })
  price: number;

  @Column({ type: 'bigint' })
  buy: number;

  @Column({ type: 'bigint' })
  sell: number;
}
