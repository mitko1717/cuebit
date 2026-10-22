import { Injectable } from '@nestjs/common';
import type { Bot } from 'grammy';
import { buildKeyboard, escapeHtml } from '../../common/render';
import { formatLocal } from '../../common/schedule';
import type { OccurrenceStatus } from '../../entities/types';
import { ItemsService } from '../../items/items.service';
import { OccurrencesService } from '../../notifications/occurrences.service';
import { PlanService } from '../../notifications/plan.service';
import { ProjectsService } from '../../projects/projects.service';
import { argsOf, describeItem, idArg, itemDetails, replyHtml, type BotContext, type BotHandler } from '../bot-context';

const STATUS_ICONS: Record<OccurrenceStatus, string> = {
  sent: '📨',
  snoozed: '⏰',
  done: '✅',
  problem: '⚠️',
  missed: '⌛',
  error: '❌',
  info: 'ℹ️',
};

/** Read-only commands: /today, /plan, /open, /list, /show, /history, /links. */
@Injectable()
export class OverviewHandler implements BotHandler {
  constructor(
    private readonly items: ItemsService,
    private readonly projects: ProjectsService,
    private readonly occurrences: OccurrencesService,
    private readonly plan: PlanService,
  ) {}

  register(bot: Bot<BotContext>): void {
    bot.command('today', async (ctx) => {
      await replyHtml(ctx, await this.plan.today(ctx.user));
    });

    bot.command('plan', async (ctx) => {
      const days = Math.min(Number(argsOf(ctx)) || 7, 31);
      const plan = await this.plan.plan(ctx.user, new Date(), days);

      await replyHtml(ctx, `<b>${ctx.m.plan.title(days)}</b>\n${plan}`);
    });

    bot.command('open', async (ctx) => {
      const text = await this.plan.openList(ctx.user);

      await replyHtml(ctx, text || ctx.m.replies.allClosed);
    });

    bot.command('list', async (ctx) => {
      const projectSlug = argsOf(ctx) || undefined;
      const items = await this.items.list(ctx.user.id, { projectSlug });

      if (items.length === 0) {
        await replyHtml(ctx, ctx.m.replies.noItems);
        return;
      }

      const groups = new Map<string, string[]>();

      for (const item of items) {
        const group = ctx.m.kinds[item.kind];
        const lines = groups.get(group) ?? [];

        lines.push(describeItem(item));
        groups.set(group, lines);
      }

      const blocks = [...groups.entries()].map(([group, lines]) => `<b>${group}</b>\n${lines.join('\n')}`);

      await replyHtml(ctx, blocks.join('\n\n'));
    });

    bot.command('show', async (ctx) => {
      const item = await this.items.get(ctx.user.id, idArg(argsOf(ctx)));

      await replyHtml(ctx, itemDetails(item, ctx.m));
    });

    bot.command('history', async (ctx) => {
      const arg = argsOf(ctx);
      const itemId = arg.startsWith('#') ? idArg(arg) : undefined;
      const limit = itemId ? 20 : Math.min(Number(arg) || 15, 50);
      const rows = await this.occurrences.history(ctx.user.id, limit, itemId);

      const lines = rows.map((row) => {
        const at = formatLocal(row.sentAt ?? row.createdAt, ctx.user.timezone);
        const notes = row.notes.map((note) => `\n   📝 ${escapeHtml(note.text)}`).join('');

        return `${STATUS_ICONS[row.status]} ${at} ${escapeHtml(row.title)}${notes}`;
      });

      await replyHtml(ctx, lines.join('\n') || ctx.m.replies.noHistory);
    });

    bot.command('links', async (ctx) => {
      const slug = argsOf(ctx);
      const projects = slug ? [await this.projects.get(ctx.user.id, slug)] : await this.projects.list(ctx.user.id);
      const withLinks = projects.filter((project) => project.links.length > 0);

      if (withLinks.length === 0) {
        await replyHtml(ctx, ctx.m.replies.noLinks);
        return;
      }

      for (const project of withLinks) {
        await ctx.reply(`<b>${escapeHtml(`${project.emoji} ${project.name}`)}</b>`, {
          parse_mode: 'HTML',
          reply_markup: buildKeyboard(project.links),
        });
      }
    });
  }
}
