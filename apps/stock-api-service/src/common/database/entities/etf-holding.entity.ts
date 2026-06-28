import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('etf_holdings')
@Index(['etfId', 'weight'])
export class ETFHoldingEntity {
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'etf_id' })
  etfId: string;
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @Column({ type: 'varchar', length: 50, name: 'stock_name', nullable: true })
  stockName: string | null;
  @Column({ type: 'numeric', precision: 6, scale: 2, nullable: true })
  weight: number | null;
  @Column({ type: 'bigint', nullable: true })
  shares: number | null;
  @Column({ type: 'date', name: 'updated_date', nullable: true })
  updatedDate: Date | null;
}
