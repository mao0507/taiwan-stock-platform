import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity('etf_info')
export class ETFInfoEntity {
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'etf_id' })
  etfId: string;
  @Column({ type: 'jsonb', nullable: true })
  items: [string, string][] | null;
  @Column({ type: 'date', name: 'updated_date', nullable: true })
  updatedDate: Date | null;
}
