import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity('crawler_logs')
export class CrawlerLogEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100, name: 'crawler_name' })
  crawlerName: string;

  @Column({ type: 'timestamptz', name: 'run_at' })
  runAt: Date;

  @Column({ type: 'enum', enum: ['success', 'failed', 'partial'] })
  status: 'success' | 'failed' | 'partial';

  @Column({ type: 'int', name: 'records_count', nullable: true })
  recordsCount: number | null;

  @Column({ type: 'text', name: 'error_message', nullable: true })
  errorMessage: string | null;

  @Column({ type: 'int', name: 'duration_ms', nullable: true })
  durationMs: number | null;
}
