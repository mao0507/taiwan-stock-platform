import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('broker_trading')
@Index(['stockId', 'date'])
export class BrokerTradingEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @PrimaryColumn({ type: 'varchar', length: 60, name: 'broker_name' })
  brokerName: string;

  @Column({ type: 'bigint' })
  buy: number;

  @Column({ type: 'bigint' })
  sell: number;

  @Column({ type: 'bigint' })
  net: number;
}
