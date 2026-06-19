import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('sector_performance')
@Index(['sectorName', 'date'], { unique: true })
export class SectorPerformanceEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 50, name: 'sector_name' })
  sectorName: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'index_value' })
  indexValue: number;

  @Column({ type: 'numeric', precision: 10, scale: 2 })
  change: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'change_pct' })
  changePct: number;

  @Column({ type: 'bigint', nullable: true })
  volume: number | null;

  @Column({ type: 'bigint', nullable: true })
  value: number | null;
}
