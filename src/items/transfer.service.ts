import { Injectable } from '@nestjs/common';
import { UserError } from '../common/user-error';
import type { Item } from '../entities/item.entity';
import type { ItemOptions, Kind, Link } from '../entities/types';
import type { User } from '../entities/user.entity';
import { ProjectsService } from '../projects/projects.service';
import { parseKind } from './item-form';
import { ItemsService } from './items.service';

export interface ExportedProject {
  slug: string;
  name: string;
  emoji?: string;
  links?: Link[];
  context?: string;
}

export interface ExportedItem {
  key: string;
  project?: string | null;
  kind: Kind;
  emoji?: string | null;
  title: string;
  body?: string;
  links?: Link[];
  when?: string | null;
  escalate?: boolean;
  options?: ItemOptions;
  check_type?: string | null;
  check_config?: Record<string, unknown>;
  active?: boolean;
}

/** The exchange format: /export output, /import input, the seed file and what an agent generates. */
export interface ExportData {
  version: 1;
  projects: ExportedProject[];
  items: ExportedItem[];
}

export interface ImportResult {
  projects: number;
  created: number;
  updated: number;
}

@Injectable()
export class TransferService {
  constructor(
    private readonly items: ItemsService,
    private readonly projects: ProjectsService,
  ) {}

  async export(user: User, projectSlug?: string): Promise<ExportData> {
    const allProjects = await this.projects.list(user.id);
    const projects = projectSlug ? allProjects.filter((project) => project.slug === projectSlug) : allProjects;
    const items = await this.items.list(user.id, { projectSlug });

    return {
      version: 1,
      projects: projects.map(({ slug, name, emoji, links, context }) => ({ slug, name, emoji, links, context })),
      items: items.map((item) => this.exportItem(item)),
    };
  }

  private exportItem(item: Item): ExportedItem {
    return {
      key: item.key ?? `item-${item.id}`,
      project: item.project?.slug ?? null,
      kind: item.kind,
      emoji: item.emoji,
      title: item.title,
      body: item.body,
      links: item.links,
      when: item.schedule,
      escalate: item.escalate,
      options: item.options,
      check_type: item.checkType,
      check_config: item.checkConfig,
      active: item.active,
    };
  }

  /** Upserts projects by slug and items by key. Idempotent; done one-offs are not resurrected. */
  async import(user: User, data: ExportData): Promise<ImportResult> {
    this.validate(data);
    await this.dryRun(user, data);

    const result: ImportResult = { projects: 0, created: 0, updated: 0 };

    for (const project of data.projects ?? []) {
      await this.projects.upsert(user.id, project);
      result.projects += 1;
    }

    for (const entry of data.items ?? []) {
      const existing = await this.items.findByKey(user.id, entry.key);
      const project = entry.project ? await this.projects.get(user.id, entry.project) : null;
      const fields: Partial<Item> = {
        key: entry.key,
        projectId: project?.id ?? null,
        kind: parseKind(entry.kind),
        emoji: entry.emoji ?? null,
        title: entry.title,
        body: entry.body ?? '',
        links: entry.links ?? [],
        escalate: entry.escalate ?? true,
        options: entry.options ?? {},
        checkType: entry.check_type ?? null,
        checkConfig: entry.check_config ?? {},
        active: entry.active ?? true,
      };
      const scheduleChanged = !existing || (existing.schedule ?? '') !== (entry.when ?? '');

      if (scheduleChanged) {
        Object.assign(fields, this.items.scheduleColumns(entry.when, user));
      }

      if (!existing) {
        await this.items.create(user, fields);
        result.created += 1;

        continue;
      }

      const wasDone = existing.doneAt !== null;

      if (wasDone && !scheduleChanged) {
        delete fields.active;
      }

      await this.items.update(user, existing, fields);
      result.updated += 1;
    }

    return result;
  }

  /** Catches bad kinds, schedules and unknown projects before anything is written. */
  private async dryRun(user: User, data: ExportData): Promise<void> {
    const fileProjects = new Set((data.projects ?? []).map((project) => project.slug.toLowerCase()));

    for (const entry of data.items ?? []) {
      parseKind(entry.kind);

      try {
        this.items.scheduleColumns(entry.when, user);
      } catch (error) {
        throw new UserError(`«${entry.key}»: ${(error as Error).message}`);
      }

      const slug = entry.project?.toLowerCase();
      const projectKnown = !slug || fileProjects.has(slug) || (await this.projects.find(user.id, slug)) !== null;

      if (!projectKnown) {
        throw new UserError(`«${entry.key}»: проєкту «${entry.project}» немає ні у файлі, ні в базі`);
      }
    }
  }

  private validate(data: ExportData): void {
    const isObject = typeof data === 'object' && data !== null;

    if (!isObject || !Array.isArray(data.items ?? []) || !Array.isArray(data.projects ?? [])) {
      throw new UserError('Очікую JSON виду {"version":1,"projects":[...],"items":[...]} — /prompt дає шаблон');
    }

    const keys = new Set<string>();

    for (const entry of data.items ?? []) {
      if (!entry.key || !entry.title || !entry.kind) {
        throw new UserError(`Кожен item потребує key, kind, title. Проблема: ${JSON.stringify(entry).slice(0, 120)}`);
      }

      if (keys.has(entry.key)) {
        throw new UserError(`Ключ «${entry.key}» повторюється`);
      }

      keys.add(entry.key);
    }
  }
}
