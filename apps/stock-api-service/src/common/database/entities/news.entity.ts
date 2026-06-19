import {
  Entity, Column, PrimaryGeneratedColumn,
  Index, CreateDateColumn,
} from 'typeorm';

export enum NewsSource { MOPS = 'mops', CNYES = 'cnyes', YAHOO = 'yahoo', MONEYDJ = 'moneydj', TWSE = 'twse' }
export enum NewsCategory { MAJOR = 'major_announcement', MARKET = 'market_news', ANALYST = 'analyst', OFFICIAL = 'official' }

@Entity('news')
export class NewsEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  @Column({ type: 'text', nullable: true })
  summary: string | null;

  @Column({ type: 'enum', enum: NewsSource })
  source: NewsSource;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 1000 })
  url: string;

  @Column({ type: 'timestamptz', name: 'published_at' })
  publishedAt: Date;

  @CreateDateColumn({ name: 'crawled_at' })
  crawledAt: Date;

  @Column({ type: 'enum', enum: NewsCategory })
  category: NewsCategory;

  @Column({ type: 'boolean', default: false, name: 'is_mops_permanent' })
  isMopsPermanent: boolean;
}
