import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('margin_trading')
@Index(['stockId', 'date'], { unique: true })
export class MarginTradingEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'bigint', name: 'margin_balance' })
  marginBalance: number;

  @Column({ type: 'bigint', name: 'margin_change' })
  marginChange: number;

  @Column({ type: 'bigint', name: 'margin_limit' })
  marginLimit: number;

  @Column({ type: 'bigint', name: 'short_balance' })
  shortBalance: number;

  @Column({ type: 'bigint', name: 'short_change' })
  shortChange: number;

  @Column({ type: 'bigint', name: 'short_limit' })
  shortLimit: number;

  @Column({ type: 'bigint', nullable: true })
  offset: number | null;
}
