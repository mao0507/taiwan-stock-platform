import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('ex_dividend_calendar')
@Index(['exDate'])
export class ExDividendCalendarEntity {
  @PrimaryColumn({ type: 'date', name: 'ex_date' })
  exDate: Date;
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @Column({ type: 'varchar', length: 50, name: 'stock_name', nullable: true })
  stockName: string | null;
  @Column({ type: 'numeric', precision: 10, scale: 4, name: 'cash_dividend', nullable: true })
  cashDividend: number | null;
  @Column({ type: 'numeric', precision: 12, scale: 8, name: 'stock_dividend_ratio', nullable: true })
  stockDividendRatio: number | null;
}
