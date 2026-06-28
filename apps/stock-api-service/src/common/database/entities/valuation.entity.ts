import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('valuations')
@Index(['stockId', 'date'])
export class ValuationEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true })
  pe: number | null;
  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true })
  pb: number | null;
  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'dividend_yield', nullable: true })
  dividendYield: number | null;
}
