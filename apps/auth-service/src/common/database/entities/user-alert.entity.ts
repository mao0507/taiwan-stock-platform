import {
  Entity, Column, PrimaryGeneratedColumn,
  CreateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

export enum AlertType {
  PRICE_ABOVE = 'price_above',
  PRICE_BELOW = 'price_below',
  VOLUME_ABOVE = 'volume_above',
}

@Entity('user_alerts')
export class UserAlertEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'varchar', length: 10, name: 'stock_id' })
  stockId: string;

  @Column({ type: 'enum', enum: AlertType, name: 'alert_type' })
  alertType: AlertType;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  threshold: number;

  @Column({ type: 'boolean', default: false, name: 'is_triggered' })
  isTriggered: boolean;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
