import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('institutional_trading')
@Index(['stockId', 'date'], { unique: true })
export class InstitutionalTradingEntity {
  @PrimaryColumn({ type: 'date' })
  date: Date;

  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'bigint', name: 'foreign_buy' })
  foreignBuy: number;

  @Column({ type: 'bigint', name: 'foreign_sell' })
  foreignSell: number;

  @Column({ type: 'bigint', name: 'foreign_net' })
  foreignNet: number;

  @Column({ type: 'bigint', name: 'trust_buy' })
  trustBuy: number;

  @Column({ type: 'bigint', name: 'trust_sell' })
  trustSell: number;

  @Column({ type: 'bigint', name: 'trust_net' })
  trustNet: number;

  @Column({ type: 'bigint', name: 'dealer_buy' })
  dealerBuy: number;

  @Column({ type: 'bigint', name: 'dealer_sell' })
  dealerSell: number;

  @Column({ type: 'bigint', name: 'dealer_net' })
  dealerNet: number;

  @Column({ type: 'bigint', name: 'total_net' })
  totalNet: number;
}
