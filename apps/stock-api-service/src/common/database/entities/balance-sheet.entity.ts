import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('balance_sheets')
@Index(['stockId', 'year', 'quarter'])
export class BalanceSheetEntity {
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @PrimaryColumn({ type: 'int' })
  year: number;
  @PrimaryColumn({ type: 'int' })
  quarter: number;
  @Column({ type: 'bigint', name: 'total_assets', nullable: true })
  totalAssets: number | null;
  @Column({ type: 'bigint', name: 'total_equity', nullable: true })
  totalEquity: number | null;
  @Column({ type: 'bigint', name: 'current_assets', nullable: true })
  currentAssets: number | null;
  @Column({ type: 'bigint', name: 'current_liabilities', nullable: true })
  currentLiabilities: number | null;
  @Column({ type: 'bigint', name: 'accounts_receivable', nullable: true })
  accountsReceivable: number | null;
  @Column({ type: 'bigint', name: 'inventories', nullable: true })
  inventories: number | null;
  @Column({ type: 'bigint', name: 'contract_liabilities', nullable: true })
  contractLiabilities: number | null;
}
