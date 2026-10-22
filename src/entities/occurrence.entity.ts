import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Item } from './item.entity';
import type { Note, OccurrenceStatus } from './types';

/** One sent notification of an item: its message, status and the user's reaction. */
@Entity('occurrences')
@Index(['status'])
@Index(['itemId', 'createdAt'])
@Index(['chatId', 'messageId'])
export class Occurrence {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'user_id', type: 'int' })
  userId!: number;

  @Column({ name: 'item_id', type: 'int' })
  itemId!: number;

  @ManyToOne(() => Item, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item?: Item;

  @Column({ type: 'text', default: 'error' })
  status!: OccurrenceStatus;

  /** Header snapshot at send time (the item may be renamed later). */
  @Column({ type: 'text' })
  title!: string;

  /** Rendered HTML of the last sent message — used to edit it after a button press. */
  @Column({ type: 'text', default: '' })
  text!: string;

  @Column({ name: 'chat_id', type: 'bigint', nullable: true })
  chatId!: number | null;

  @Column({ name: 'message_id', type: 'int', nullable: true })
  messageId!: number | null;

  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true })
  sentAt!: Date | null;

  @Column({ name: 'acted_at', type: 'timestamptz', nullable: true })
  actedAt!: Date | null;

  @Column({ name: 'snooze_until', type: 'timestamptz', nullable: true })
  snoozeUntil!: Date | null;

  @Column({ name: 'escalate_at', type: 'timestamptz', nullable: true })
  escalateAt!: Date | null;

  @Column({ name: 'escalated_at', type: 'timestamptz', nullable: true })
  escalatedAt!: Date | null;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  notes!: Note[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
