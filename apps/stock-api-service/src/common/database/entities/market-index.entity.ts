import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity('market_index')
export class MarketIndexEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'taiex_close' })
  taiexClose: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, name: 'taiex_change' })
  taiexChange: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, name: 'taiex_change_pct' })
  taiexChangePct: number;

  @Column({ type: 'bigint', name: 'total_volume' })
  totalVolume: number;

  @Column({ type: 'bigint', name: 'total_value' })
  totalValue: number;

  @Column({ type: 'int', name: 'up_count' })
  upCount: number;

  @Column({ type: 'int', name: 'down_count' })
  downCount: number;

  @Column({ type: 'int', name: 'flat_count' })
  flatCount: number;

  @Column({ type: 'int', name: 'limit_up_count' })
  limitUpCount: number;

  @Column({ type: 'int', name: 'limit_down_count' })
  limitDownCount: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'taiex_open', nullable: true })
  taiexOpen: number | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'taiex_high', nullable: true })
  taiexHigh: number | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'taiex_low', nullable: true })
  taiexLow: number | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'taiex_prev_close', nullable: true })
  taiexPrevClose: number | null;
}
