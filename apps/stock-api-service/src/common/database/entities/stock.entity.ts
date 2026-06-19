import {
  Entity, Column, PrimaryColumn,
  CreateDateColumn, UpdateDateColumn,
} from 'typeorm';

export enum Market { TWSE = 'TWSE', TPEX = 'TPEX' }

@Entity('stocks')
export class StockEntity {
  @PrimaryColumn({ type: 'varchar', length: 10 })
  id: string;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'enum', enum: Market })
  market: Market;

  @Column({ type: 'varchar', length: 50, nullable: true })
  sector: string | null;

  @Column({ type: 'date', nullable: true, name: 'listing_date' })
  listingDate: Date | null;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
