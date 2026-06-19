import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('daily_quotes')
@Index(['stockId', 'date'], { unique: true })
export class DailyQuoteEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  open: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  high: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  low: number;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  close: number;

  @Column({ type: 'bigint' })
  volume: number;

  @Column({ type: 'bigint' })
  value: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  change: number | null;

  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'change_pct', nullable: true })
  changePct: number | null;

  @Column({ type: 'int', name: 'transaction_count', nullable: true })
  transactionCount: number | null;
}
