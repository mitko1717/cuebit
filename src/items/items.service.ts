import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { firstRun, nextCronRun, parseWhen } from '../common/schedule';
import { UserError } from '../common/user-error';
import { appConfig } from '../config/app.config';
import { Item } from '../entities/item.entity';
import type { Kind } from '../entities/types';
import type { User } from '../entities/user.entity';
import { CHECK_TYPES, isAdminOnlyCheck } from '../checks/check-handlers';
import { ProjectsService } from '../projects/projects.service';
import type { ItemForm } from './item-form';

export type ScheduleColumns = Pick<Item, 'schedule' | 'cron' | 'runAt' | 'nextRunAt' | 'timezone'>;

export interface ItemFilter {
  projectSlug?: string;
  kind?: Kind;
  activeOnly?: boolean;
}

@Injectable()
export class ItemsService {
  constructor(
    @InjectRepository(Item) private readonly items: Repository<Item>,
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
    private readonly projects: ProjectsService,
  ) {}

  /** Turns a human schedule ("пт 17:00", "2026-10-24", "") into stored columns, in the user's time zone. */
  scheduleColumns(when: string | null | undefined, user: User, now = new Date()): ScheduleColumns {
    const text = (when ?? '').trim();
    const parsed = parseWhen(text, { tz: user.timezone, now, defaultHour: user.defaultHour });

    return {
      schedule: text || null,
      cron: parsed.type === 'cron' ? parsed.cron : null,
      runAt: parsed.type === 'once' ? parsed.runAt : null,
      nextRunAt: firstRun(parsed, user.timezone, now),
      timezone: user.timezone,
    };
  }

  async get(userId: number, id: number): Promise<Item> {
    const item = await this.items.findOne({ where: { id, userId }, relations: { project: true } });

    if (!item) {
      throw new UserError(`Запису #${id} немає`);
    }

    return item;
  }

  findByKey(userId: number, key: string): Promise<Item | null> {
    return this.items.findOne({ where: { userId, key }, relations: { project: true } });
  }

  findWithRelations(id: number): Promise<Item | null> {
    return this.items.findOne({ where: { id }, relations: { project: true, user: true } });
  }

  list(userId: number, filter: ItemFilter = {}): Promise<Item[]> {
    const query = this.items
      .createQueryBuilder('item')
      .leftJoinAndSelect('item.project', 'project')
      .where('item.user_id = :userId', { userId })
      .orderBy('project.slug', 'ASC', 'NULLS FIRST')
      .addOrderBy('item.kind')
      .addOrderBy('item.id');

    if (filter.projectSlug) {
      query.andWhere('project.slug = :slug', { slug: filter.projectSlug.toLowerCase() });
    }

    if (filter.kind) {
      query.andWhere('item.kind = :kind', { kind: filter.kind });
    }

    if (filter.activeOnly) {
      query.andWhere('item.active');
    }

    return query.getMany();
  }

  openTodos(userId: number): Promise<Item[]> {
    return this.items.find({
      where: { userId, kind: 'todo', active: true, doneAt: IsNull() },
      relations: { project: true },
      order: { id: 'ASC' },
    });
  }

  async create(user: User, fields: Partial<Item>): Promise<Item> {
    await this.assertWithinLimit(user);
    this.assertCheckAllowed(user, fields);

    const item = this.items.create({ ...fields, userId: user.id });
    const saved = await this.items.save(item);

    return this.get(user.id, saved.id);
  }

  async update(user: User, item: Item, patch: Partial<Item>): Promise<Item> {
    this.assertCheckAllowed(user, { ...item, ...patch });

    const { project: _project, user: _user, ...columns } = patch;

    await this.items.update({ id: item.id, userId: user.id }, columns as QueryDeepPartialEntity<Item>);

    return this.get(user.id, item.id);
  }

  async remove(user: User, item: Item): Promise<void> {
    await this.items.delete({ id: item.id, userId: user.id });
  }

  async createFromForm(user: User, form: ItemForm): Promise<Item> {
    if (!form.title) {
      throw new UserError('Потрібна назва: «назва: ...»');
    }

    const schedule = this.scheduleColumns(form.when, user);
    const kind: Kind = form.kind ?? (schedule.schedule ? 'task' : 'todo');
    const project = form.project ? await this.projects.get(user.id, form.project) : null;

    if (kind === 'check' && !form.checkType) {
      throw new UserError('Для автоперевірки потрібні «перевірка: http» і «конфіг: {...}»');
    }

    return this.create(user, {
      key: form.key ?? null,
      projectId: project?.id ?? null,
      kind,
      emoji: form.emoji ?? null,
      title: form.title,
      body: form.body ?? '',
      links: form.links,
      escalate: form.escalate ?? true,
      options: form.options,
      checkType: form.checkType ?? null,
      checkConfig: form.checkConfig ?? {},
      active: form.active ?? true,
      ...schedule,
    });
  }

  /** Default items every new user gets. */
  async createDefaults(user: User): Promise<void> {
    await this.create(user, {
      key: 'digest-daily',
      kind: 'digest',
      emoji: '☀️',
      title: 'План на день',
      ...this.scheduleColumns('щодня 08:00', user),
    });
  }

  /**
   * Atomically claims due items of all users: locks them, stores the next run, then returns them.
   * Safe with several instances (SKIP LOCKED) and never re-sends after a crash mid-send.
   */
  async claimDue(now: Date): Promise<Item[]> {
    const claimedIds = await this.dataSource.transaction(async (manager) => {
      const due = await manager
        .createQueryBuilder(Item, 'item')
        .where('item.active')
        .andWhere('item.next_run_at <= :now', { now })
        .orderBy('item.next_run_at')
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .getMany();

      for (const item of due) {
        const nextRunAt = item.cron ? nextCronRun(item.cron, item.timezone, now) : null;

        await manager.update(Item, { id: item.id }, { nextRunAt, lastRunAt: now });
      }

      return due.map((item) => item.id);
    });

    if (claimedIds.length === 0) {
      return [];
    }

    return this.items
      .createQueryBuilder('item')
      .leftJoinAndSelect('item.project', 'project')
      .innerJoinAndSelect('item.user', 'user')
      .where('item.id IN (:...ids)', { ids: claimedIds })
      .andWhere('user.blocked_at is null')
      .orderBy('item.id')
      .getMany();
  }

  async markOneOffDone(item: Item, now: Date): Promise<void> {
    if (item.cron) {
      return;
    }

    await this.items.update({ id: item.id }, { doneAt: now, active: false, nextRunAt: null });
  }

  async saveState(item: Item): Promise<void> {
    await this.items.update({ id: item.id }, { state: item.state });
  }

  async setMute(item: Item, until: Date): Promise<void> {
    await this.items.update({ id: item.id }, { muteUntil: until });
  }

  private async assertWithinLimit(user: User): Promise<void> {
    const count = await this.items.countBy({ userId: user.id });

    if (count >= this.config.maxItemsPerUser) {
      throw new UserError(`Ліміт записів: ${this.config.maxItemsPerUser}. Видали зайві: /list, /del id`);
    }
  }

  private assertCheckAllowed(user: User, fields: Partial<Item>): void {
    if (fields.kind !== 'check' || !fields.checkType) {
      return;
    }

    if (!CHECK_TYPES.includes(fields.checkType)) {
      throw new UserError(`Невідомий тип перевірки «${fields.checkType}». Є: ${CHECK_TYPES.join(', ')}`);
    }

    if (isAdminOnlyCheck(fields.checkType) && user.role !== 'admin') {
      throw new UserError(`Перевірка «${fields.checkType}» використовує секрети сервера — доступна лише адміну`);
    }
  }
}
