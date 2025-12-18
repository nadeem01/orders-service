import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('outbox')
export class Outbox {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  event_type: string;

  @Column({ type: 'uuid' })
  order_id: string;

  @Column({ type: 'text' })
  tenant_id: string;

  @Column({ type: 'json' })
  payload: Record<string, any>;

  @CreateDateColumn({ type: 'timestamptz' })
  published_at: Date | null;
}
