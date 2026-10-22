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
import type { Link } from './types';
import { User } from './user.entity';

@Entity('projects')
@Index(['userId', 'slug'], { unique: true })
export class Project {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'user_id', type: 'int' })
  userId!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'text' })
  slug!: string;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text', default: '📁' })
  emoji!: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  links!: Link[];

  /**
   * Project context (markdown): what the project is, metrics and baselines, routines, links, costs.
   * Source of truth for the agent that generates and updates this project's notifications.
   */
  @Column({ type: 'text', default: '' })
  context!: string;

  @Column({ name: 'context_updated_at', type: 'timestamptz', nullable: true })
  contextUpdatedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
