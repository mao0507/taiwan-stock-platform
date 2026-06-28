import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('shareholder_dispersion')
@Index(['stockId', 'date'])
export class ShareholderDispersionEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'big_holder_pct', nullable: true })
  bigHolderPct: number | null;
  @Column({ type: 'int', name: 'big_holder_count', nullable: true })
  bigHolderCount: number | null;
  @Column({ type: 'int', name: 'total_holders', nullable: true })
  totalHolders: number | null;
}
