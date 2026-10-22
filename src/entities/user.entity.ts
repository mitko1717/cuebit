import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import type { UserRole } from './types';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'telegram_id', type: 'bigint', unique: true })
  telegramId!: number;

  /** Where notifications go: private chat by default, or a channel the user configured. */
  @Column({ name: 'chat_id', type: 'bigint' })
  chatId!: number;

  @Column({ type: 'text', nullable: true })
  username!: string | null;

  @Column({ name: 'first_name', type: 'text', nullable: true })
  firstName!: string | null;

  @Column({ type: 'text', default: 'user' })
  role!: UserRole;

  /** Interface language: 'uk' | 'en'. */
  @Column({ type: 'text', default: 'uk' })
  language!: string;

  @Column({ type: 'text', default: 'Europe/Kyiv' })
  timezone!: string;

  /** Local hour of the single follow-up for unfinished tasks. */
  @Column({ name: 'escalate_hour', type: 'int', default: 9 })
  escalateHour!: number;

  /** Default hour for "завтра", date-only schedules and snooze-to-tomorrow. */
  @Column({ name: 'default_hour', type: 'int', default: 10 })
  defaultHour!: number;

  /** Set when the user blocked the bot — nothing is sent until they come back. */
  @Column({ name: 'blocked_at', type: 'timestamptz', nullable: true })
  blockedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
