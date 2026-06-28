import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('monthly_revenue')
@Index(['stockId', 'yearMonth'])
export class MonthlyRevenueEntity {
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @PrimaryColumn({ type: 'varchar', length: 6, name: 'year_month' })
  yearMonth: string;
  @Column({ type: 'bigint', nullable: true })
  revenue: number | null;
  @Column({ type: 'numeric', precision: 10, scale: 2, name: 'mom_pct', nullable: true })
  momPct: number | null;
  @Column({ type: 'numeric', precision: 10, scale: 2, name: 'yoy_pct', nullable: true })
  yoyPct: number | null;
  @Column({ type: 'bigint', name: 'cum_revenue', nullable: true })
  cumRevenue: number | null;
  @Column({ type: 'numeric', precision: 10, scale: 2, name: 'cum_yoy_pct', nullable: true })
  cumYoyPct: number | null;
}
