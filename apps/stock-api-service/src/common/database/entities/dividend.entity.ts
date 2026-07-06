import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('dividends')
@Index(['stockId', 'dividendYear'])
export class DividendEntity {
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'dividend_year' })
  dividendYear: string;
  @PrimaryColumn({ type: 'varchar', length: 10 })
  period: string;
  @Column({ type: 'numeric', precision: 10, scale: 4, name: 'cash_dividend', nullable: true })
  cashDividend: number | null;
  @Column({ type: 'numeric', precision: 10, scale: 4, name: 'stock_dividend', nullable: true })
  stockDividend: number | null;
  @Column({ type: 'date', name: 'ex_dividend_date', nullable: true })
  exDividendDate: Date | null;
}
