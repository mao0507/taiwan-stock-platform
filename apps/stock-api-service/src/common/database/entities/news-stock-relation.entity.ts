import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('news_stock_relations')
export class NewsStockRelationEntity {
  @PrimaryColumn({ type: 'uuid', name: 'news_id' })
  newsId: string;

  @Index()
  @PrimaryColumn({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;
}
