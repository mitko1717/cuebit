import type { Bot, Context } from 'grammy';
import { chunkText, escapeHtml, itemHeader } from '../common/render';
import { formatLocal } from '../common/schedule';
import { UserError } from '../common/user-error';
import type { Item } from '../entities/item.entity';
import type { User } from '../entities/user.entity';
import type { Messages } from '../i18n/i18n';

/** grammY context with the resolved Cuebit user and their messages. */
export type BotContext = Context & { user: User; m: Messages };

export interface BotHandler {
  register(bot: Bot<BotContext>): void;
}

export function argsOf(ctx: Context): string {
  const text = ctx.message?.text ?? ctx.message?.caption ?? '';

  return text.replace(/^\/\S+\s?/, '').trim();
}

export function idArg(raw: string): number {
  const id = Number(raw.replace('#', ''));
  if (!Number.isInteger(id) || id <= 0) throw new UserError((m) => m.errors.idRequired);

  return id;
}

export async function replyHtml(ctx: Context, text: string): Promise<void> {
  for (const part of chunkText(text)) {
    await ctx.reply(part, { parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
  }
}

export function describeItem(item: Item): string {
  const nextRun = item.nextRunAt && item.active ? ` · ⏭ ${formatLocal(item.nextRunAt, item.timezone)}` : '';
  const paused = item.active ? '' : ' · ⏸';
  const done = item.doneAt ? ' · ✅' : '';

  return `<code>#${item.id}</code> ${escapeHtml(itemHeader(item))}${nextRun}${paused}${done}`;
}

export function itemDetails(item: Item, m: Messages): string {
  const d = m.details;
  const cron = item.cron ? ` <code>${escapeHtml(item.cron)}</code>` : '';
  const nextRun = item.nextRunAt ? formatLocal(item.nextRunAt, item.timezone, 'ccc dd.MM.yyyy HH:mm', m.locale) : '—';
  const lines = [
    `<b>${escapeHtml(itemHeader(item))}</b>  <code>#${item.id}</code>`,
    `${d.kind}: ${item.kind} (${m.kinds[item.kind]})`,
    `${d.project}: ${item.project?.slug ?? '—'}`,
    `${d.when}: ${escapeHtml(item.schedule ?? d.undated)}${cron}`,
    `${d.next}: ${nextRun}`,
    `${d.active}: ${item.active ? d.yes : d.no} · ${d.escalation}: ${item.escalate ? d.yes : d.no}`,
  ];

  if (item.key) lines.push(`${d.key}: <code>${escapeHtml(item.key)}</code>`);

  if (item.checkType) {
    lines.push(`${d.check}: ${item.checkType} <code>${escapeHtml(JSON.stringify(item.checkConfig))}</code>`);

    if (item.state.lastText) lines.push(`${d.lastResult}: ${item.state.alerted ? '🔴' : '🟢'} ${escapeHtml(item.state.lastText)}`);
  }

  if (item.muteUntil && item.muteUntil > new Date()) lines.push(d.mutedUntil(formatLocal(item.muteUntil, item.timezone)));

  if (item.links.length > 0) {
    const links = item.links.map((link, index) => `${index + 1}. ${escapeHtml(link.label)} — ${escapeHtml(link.url)}`);

    lines.push(`${d.links}:\n${links.join('\n')}`);
  }

  if (item.body) lines.push(`\n${escapeHtml(item.body)}`);

  return lines.join('\n');
}
