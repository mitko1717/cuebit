import { Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import { escapeHtml, itemHeader } from '../common/render';
import { cronRunsBetween, formatLocal } from '../common/schedule';
import type { User } from '../entities/user.entity';
import { messages } from '../i18n/i18n';
import { ItemsService } from '../items/items.service';
import { OccurrencesService } from './occurrences.service';

/** Read-only views for the digest and /today, /plan, /open. */
@Injectable()
export class PlanService {
  constructor(
    private readonly items: ItemsService,
    private readonly occurrences: OccurrencesService,
  ) {}

  async plan(user: User, from: Date, days: number): Promise<string> {
    const tz = user.timezone;
    const m = messages(user.language);
    const start = DateTime.fromJSDate(from).setZone(tz);
    const end = start.plus({ days }).startOf('day').toJSDate();
    const items = await this.items.list(user.id, { activeOnly: true });
    const entries: { at: Date; line: string }[] = [];

    for (const item of items) {
      const isService = item.kind === 'check' || item.kind === 'digest';
      if (isService) continue;

      const line = `${escapeHtml(itemHeader(item))} <code>#${item.id}</code>`;

      if (item.cron) {
        const runs = cronRunsBetween(item.cron, item.timezone, start.toJSDate(), end);

        runs.forEach((at) => entries.push({ at, line }));
      } else if (item.nextRunAt && item.nextRunAt < end) {
        entries.push({ at: item.nextRunAt, line });
      }
    }

    entries.sort((a, b) => a.at.getTime() - b.at.getTime());

    const lines: string[] = [];
    let currentDay = '';

    for (const entry of entries) {
      const day = formatLocal(entry.at, tz, 'cccc dd.MM', m.locale);
      const isNewDay = day !== currentDay && days > 1;

      if (isNewDay) {
        lines.push(`\n<b>${escapeHtml(day)}</b>`);
        currentDay = day;
      }

      lines.push(`${formatLocal(entry.at, tz, 'HH:mm')} ${entry.line}`);
    }

    return lines.length > 0 ? lines.join('\n').trim() : m.plan.nothing;
  }

  async openList(user: User): Promise<string> {
    const pending = await this.occurrences.pending(user.id);
    const todos = await this.items.openTodos(user.id);
    const m = messages(user.language);
    const lines: string[] = [];

    if (pending.length > 0) {
      lines.push(m.plan.open);

      for (const occurrence of pending) {
        const sentAt = occurrence.sentAt ?? occurrence.createdAt;
        const marker = { problem: '⚠️', snoozed: '⏰' }[occurrence.status as string] ?? '•';

        lines.push(`${marker} ${escapeHtml(occurrence.title)} · ${m.plan.since(formatLocal(sentAt, user.timezone))}`);
      }
    }

    if (todos.length > 0) {
      lines.push(m.plan.todos);

      for (const todo of todos) {
        lines.push(`<code>#${todo.id}</code> ${escapeHtml(itemHeader(todo))}`);
      }
    }

    return lines.join('\n');
  }

  async checksSummary(user: User): Promise<string> {
    const checks = await this.items.list(user.id, { kind: 'check', activeOnly: true });
    if (checks.length === 0) return '';

    const m = messages(user.language);

    const failing = checks.filter((check) => check.state.alerted);
    if (failing.length === 0) return m.plan.checksOk(checks.length);

    const names = failing.map((check) => escapeHtml(itemHeader(check))).join('\n');

    return `${m.plan.checksFailing(failing.length, checks.length)}\n${names}`;
  }

  async today(user: User, now = new Date()): Promise<string> {
    const m = messages(user.language);
    const date = formatLocal(now, user.timezone, 'cccc dd.MM', m.locale);
    const sections = [
      `<b>${m.plan.today(date)}</b>`,
      await this.plan(user, now, 1),
      await this.openList(user),
      await this.checksSummary(user),
    ];

    return sections.filter(Boolean).join('\n\n');
  }
}
