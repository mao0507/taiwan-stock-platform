import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('financial_statements')
@Index(['stockId', 'year', 'quarter'])
export class FinancialStatementEntity {
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
  @PrimaryColumn({ type: 'int' })
  year: number;
  @PrimaryColumn({ type: 'int' })
  quarter: number;
  @Column({ type: 'bigint', nullable: true })
  revenue: number | null;
  @Column({ type: 'bigint', name: 'gross_profit', nullable: true })
  grossProfit: number | null;
  @Column({ type: 'bigint', name: 'op_income', nullable: true })
  opIncome: number | null;
  @Column({ type: 'bigint', name: 'pretax_income', nullable: true })
  pretaxIncome: number | null;
  @Column({ type: 'bigint', name: 'net_income', nullable: true })
  netIncome: number | null;
  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  eps: number | null;
  @Column({ type: 'bigint', name: 'cost_of_goods_sold', nullable: true })
  costOfGoodsSold: number | null;
  @Column({ type: 'bigint', name: 'op_expenses', nullable: true })
  opExpenses: number | null;
  @Column({ type: 'bigint', name: 'non_op_income', nullable: true })
  nonOpIncome: number | null;
}
