import { Injectable } from '@nestjs/common';
import type { Bot } from 'grammy';
import { escapeHtml } from '../../common/render';
import { formatLocal } from '../../common/schedule';
import { UserError } from '../../common/user-error';
import type { Item } from '../../entities/item.entity';
import type { User } from '../../entities/user.entity';
import { parseBool, parseForm, parseJsonObject, parseKind, parseLink, resolveField } from '../../items/item-form';
import { ItemsService } from '../../items/items.service';
import { CheckAlertsService } from '../../notifications/check-alerts.service';
import { DueProcessor } from '../../notifications/due-processor.service';
import { OccurrenceActionsService } from '../../notifications/occurrence-actions.service';
import { ProjectsService } from '../../projects/projects.service';
import { argsOf, describeItem, idArg, replyHtml, type BotContext, type BotHandler } from '../bot-context';


/** Creating and changing items: /add, /remind, /todo, /done, /edit, /link, /on, /off, /del, /run. */
@Injectable()
export class ItemsHandler implements BotHandler {
  constructor(
    private readonly items: ItemsService,
    private readonly projects: ProjectsService,
    private readonly actions: OccurrenceActionsService,
    private readonly checkAlerts: CheckAlertsService,
    private readonly due: DueProcessor,
  ) {}

  register(bot: Bot<BotContext>): void {
    bot.command('add', async (ctx) => {
      const form = parseForm(argsOf(ctx));
      if (!form.title) throw new UserError((m) => m.form.titleRequired);

      const item = await this.items.createFromForm(ctx.user, form);

      await replyHtml(ctx, `${ctx.m.replies.added}\n${describeItem(item)}`);
    });

    bot.command('remind', async (ctx) => {
      const [when, ...textParts] = argsOf(ctx).split('|');
      const title = textParts.join('|').trim();
      if (!title) throw new UserError((m) => m.replies.remindFormat);

      const item = await this.items.createFromForm(ctx.user, {
        title,
        when: when.trim(),
        kind: 'reminder',
        links: [],
        options: {},
      });
      const at = item.nextRunAt ? formatLocal(item.nextRunAt, item.timezone, 'ccc dd.MM HH:mm', ctx.m.locale) : '—';

      await replyHtml(ctx, ctx.m.replies.willRemind(at, item.id));
    });

    bot.command('todo', async (ctx) => {
      const text = argsOf(ctx);

      if (!text) {
        const todos = await this.items.openTodos(ctx.user.id);
        const lines = todos.map((todo) => describeItem(todo));

        await replyHtml(ctx, lines.join('\n') || ctx.m.replies.noTodos);
        return;
      }

      const { project, title } = await this.splitProjectPrefix(ctx.user, text);
      const item = await this.items.createFromForm(ctx.user, { title, project, kind: 'todo', links: [], options: {} });

      await replyHtml(ctx, ctx.m.replies.todoSaved(item.id));
    });

    bot.command('done', async (ctx) => {
      const item = await this.items.get(ctx.user.id, idArg(argsOf(ctx)));

      await this.actions.complete(ctx.user, item);
      await replyHtml(ctx, `✅ ${escapeHtml(item.title)}`);
    });

    bot.command('edit', async (ctx) => {
      const match = /^(\S+)\s+(\S+)\s*([\s\S]*)$/.exec(argsOf(ctx));
      if (!match) throw new UserError((m) => `${m.replies.editFormat}\n${m.replies.editFields}`);

      const item = await this.items.get(ctx.user.id, idArg(match[1]));
      const patch = await this.editPatch(ctx.user, item, resolveField(match[2]), match[3].trim());
      const updated = await this.items.update(ctx.user, item, patch);

      await replyHtml(ctx, `${ctx.m.replies.updated}\n${describeItem(updated)}`);
    });

    bot.command('link', async (ctx) => {
      const match = /^(\S+)\s+([\s\S]+)$/.exec(argsOf(ctx));
      if (!match) throw new UserError((m) => m.replies.linkFormat);

      const item = await this.items.get(ctx.user.id, idArg(match[1]));
      const links = [...item.links, parseLink(match[2])];

      await this.items.update(ctx.user, item, { links });
      await replyHtml(ctx, ctx.m.replies.linksCount(item.id, links.length));
    });

    bot.command('unlink', async (ctx) => {
      const [rawId, rawIndex] = argsOf(ctx).split(/\s+/);
      const item = await this.items.get(ctx.user.id, idArg(rawId ?? ''));
      const index = Number(rawIndex) - 1;
      if (!item.links[index]) throw new UserError((m) => m.replies.unlinkFormat);

      const links = item.links.filter((_, position) => position !== index);

      await this.items.update(ctx.user, item, { links });
      await replyHtml(ctx, ctx.m.replies.linkRemoved(links.length));
    });

    bot.command(['on', 'off'], async (ctx) => {
      const item = await this.items.get(ctx.user.id, idArg(argsOf(ctx)));
      const active = ctx.message?.text?.startsWith('/on') ?? false;
      const patch: Partial<Item> = { active };

      // Re-enabling: schedule from now, don't replay the past.
      if (active && item.schedule) Object.assign(patch, this.items.scheduleColumns(item.schedule, ctx.user), { doneAt: null });

      await this.items.update(ctx.user, item, patch);
      await replyHtml(ctx, `${active ? ctx.m.replies.enabled : ctx.m.replies.disabled}: ${escapeHtml(item.title)}`);
    });

    bot.command('del', async (ctx) => {
      const item = await this.items.get(ctx.user.id, idArg(argsOf(ctx)));

      await this.items.remove(ctx.user, item);
      await replyHtml(ctx, ctx.m.replies.deleted(escapeHtml(item.title)));
    });

    bot.command('run', async (ctx) => {
      const item = await this.items.get(ctx.user.id, idArg(argsOf(ctx)));

      if (item.kind === 'check') {
        const result = await this.checkAlerts.run(item, ctx.user);

        await replyHtml(ctx, `${result.ok ? '🟢' : '🔴'} ${escapeHtml(result.text)}`);
        return;
      }

      await this.due.runItem(item, ctx.user);
    });
  }

  /** "/todo pdr: текст" → project pdr, if such a project exists. */
  private async splitProjectPrefix(user: User, text: string): Promise<{ project?: string; title: string }> {
    const match = /^(\S+):\s+([\s\S]+)$/.exec(text);
    const project = match ? await this.projects.find(user.id, match[1]) : null;
    if (!match || !project) return { title: text };

    return { project: project.slug, title: match[2] };
  }

  private async editPatch(user: User, item: Item, field: string | null, value: string): Promise<Partial<Item>> {
    switch (field) {
      case 'title':
        return { title: value };

      case 'body':
        return { body: value };

      case 'when':
        return { ...this.items.scheduleColumns(value, user), doneAt: null, active: true };

      case 'kind':
        return { kind: parseKind(value) };

      case 'project': {
        const project = value ? await this.projects.get(user.id, value) : null;
        return { projectId: project?.id ?? null };
      }

      case 'escalate':
        return { escalate: parseBool(value) };

      case 'emoji':
        return { emoji: value || null };

      case 'done':
        return { options: { ...item.options, doneLabel: value || undefined } };

      case 'snooze':
        return { options: { ...item.options, snoozeHours: Number(value) || 2 } };

      case 'config':
        return { checkConfig: parseJsonObject(value), state: {} };

      case 'check':
        return { checkType: value, state: {} };

      case 'key':
        return { key: value || null };

      default:
        throw new UserError((m) => m.replies.editFields);
    }
  }
}
