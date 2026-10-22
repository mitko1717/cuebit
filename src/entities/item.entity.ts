import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Project } from './project.entity';
import type { CheckState, ItemOptions, Kind, Link } from './types';
import { User } from './user.entity';

@Entity('items')
@Index(['userId', 'key'], { unique: true, where: 'key IS NOT NULL' })
@Index('items_due_idx', ['nextRunAt'], { where: 'active' })
export class Item {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'user_id', type: 'int' })
  userId!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  /** Stable id for import/export and agent updates, e.g. "pdr-growth-weekly". */
  @Column({ type: 'text', nullable: true })
  key!: string | null;

  @Column({ name: 'project_id', type: 'int', nullable: true })
  projectId!: number | null;

  @ManyToOne(() => Project, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'project_id' })
  project?: Project | null;

  @Column({ type: 'text' })
  kind!: Kind;

  @Column({ type: 'text', nullable: true })
  emoji!: string | null;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text', default: '' })
  body!: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  links!: Link[];

  /** Schedule as the user typed it ("пт 17:00"); null = undated. */
  @Column({ type: 'text', nullable: true })
  schedule!: string | null;

  @Column({ type: 'text', nullable: true })
  cron!: string | null;

  @Column({ name: 'run_at', type: 'timestamptz', nullable: true })
  runAt!: Date | null;

  @Column({ type: 'text', default: 'Europe/Kyiv' })
  timezone!: string;

  @Column({ type: 'boolean', default: true })
  escalate!: boolean;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  options!: ItemOptions;

  @Column({ name: 'check_type', type: 'text', nullable: true })
  checkType!: string | null;

  @Column({ name: 'check_config', type: 'jsonb', default: () => "'{}'" })
  checkConfig!: Record<string, unknown>;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  state!: CheckState;

  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @Column({ name: 'next_run_at', type: 'timestamptz', nullable: true })
  nextRunAt!: Date | null;

  @Column({ name: 'last_run_at', type: 'timestamptz', nullable: true })
  lastRunAt!: Date | null;

  @Column({ name: 'mute_until', type: 'timestamptz', nullable: true })
  muteUntil!: Date | null;

  @Column({ name: 'done_at', type: 'timestamptz', nullable: true })
  doneAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
