import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, Index, ManyToOne, JoinColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('watchlists')
@Index(['userId', 'stockId'], { unique: true })
export class WatchlistEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn({ name: 'added_at' })
  addedAt: Date;
}
