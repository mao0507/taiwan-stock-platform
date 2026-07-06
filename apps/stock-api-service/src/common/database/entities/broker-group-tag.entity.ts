import { Entity, Column, PrimaryColumn, CreateDateColumn } from 'typeorm';

@Entity('broker_group_tags')
export class BrokerGroupTagEntity {
  @PrimaryColumn({ type: 'varchar', length: 60, name: 'broker_name' })
  brokerName: string;

  @Column({ type: 'varchar', length: 30 })
  tag: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
