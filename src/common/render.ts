import { InlineKeyboard } from 'grammy';
import type { Item } from '../entities/item.entity';
import type { Kind, Link } from '../entities/types';

export const KIND_EMOJI: Record<Kind, string> = {
  reminder: '🔔',
  task: '📝',
  review: '📈',
  checklist: '☑️',
  todo: '📌',
  check: '🚨',
  digest: '☀️',
};

export const KIND_LABEL: Record<Kind, string> = {
  reminder: 'нагадування',
  task: 'задача',
  review: 'огляд',
  checklist: 'чекліст',
  todo: 'справа без дати',
  check: 'автоперевірка',
  digest: 'дайджест',
};

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** "🎬 ПДР Тести · відео дня" — the item must be loaded with its project. */
export function itemHeader(item: Item): string {
  const emoji = item.emoji || KIND_EMOJI[item.kind];
  const project = item.project ? `${item.project.name} · ` : '';

  return `${emoji} ${project}${item.title}`;
}

export interface MessageParts {
  header: string;
  body: string;
  prefix?: string;
}

export function buildText(parts: MessageParts): string {
  const blocks: string[] = [];

  if (parts.prefix) {
    blocks.push(`<i>${escapeHtml(parts.prefix)}</i>`);
  }

  blocks.push(`<b>${escapeHtml(parts.header)}</b>`);

  if (parts.body.trim()) {
    blocks.push(escapeHtml(parts.body.trim()));
  }

  return blocks.join('\n');
}

/** Telegram rejects URL buttons for localhost / non-http links — those go into the text instead. */
export function isButtonUrl(url: string): boolean {
  const isHttp = /^https?:\/\//i.test(url);
  const isLocal = /^https?:\/\/(localhost|127\.|0\.0\.0\.0)/i.test(url);

  return isHttp && !isLocal;
}

export function bodyWithTextLinks(body: string, links: Link[]): string {
  const textLinks = links.filter((link) => !isButtonUrl(link.url));

  if (textLinks.length === 0) {
    return body;
  }

  const lines = textLinks.map((link) => `• ${link.label}: ${link.url}`);

  return `${body}\n\n${lines.join('\n')}`.trim();
}

export function callbackData(action: string, occurrenceId: number, arg?: string | number): string {
  const parts = ['a', action, String(occurrenceId)];

  if (arg !== undefined) {
    parts.push(String(arg));
  }

  return parts.join(':');
}

function addLinkRows(keyboard: InlineKeyboard, links: Link[]): void {
  const buttonLinks = links.filter((link) => isButtonUrl(link.url));

  buttonLinks.forEach((link, index) => {
    keyboard.url(link.label, link.url);

    const isRowEnd = index % 2 === 1;

    if (isRowEnd) {
      keyboard.row();
    }
  });

  if (buttonLinks.length % 2 === 1) {
    keyboard.row();
  }
}

function addActionRow(keyboard: InlineKeyboard, item: Item, occurrenceId: number): void {
  const doneLabel = item.options?.doneLabel;
  const snoozeHours = item.options?.snoozeHours ?? 2;

  switch (item.kind) {
    case 'check':
      keyboard
        .text('👀 Беру', callbackData('ack', occurrenceId))
        .text('🔕 3 год', callbackData('mute', occurrenceId, 3))
        .text('🔕 1 день', callbackData('mute', occurrenceId, 24));
      break;

    case 'review':
      keyboard
        .text(doneLabel ?? '✅ Переглянув', callbackData('done', occurrenceId))
        .text('⏰ Завтра', callbackData('snz', occurrenceId, 'tm'))
        .text('⚠️ Є проблема', callbackData('prob', occurrenceId));
      break;

    case 'checklist':
      keyboard
        .text(doneLabel ?? '✅ Ок', callbackData('done', occurrenceId))
        .text('⚠️ Є проблема', callbackData('prob', occurrenceId))
        .text('⏰ Завтра', callbackData('snz', occurrenceId, 'tm'));
      break;

    case 'digest':
      return;

    default:
      keyboard
        .text(doneLabel ?? '✅ Зроблено', callbackData('done', occurrenceId))
        .text(`⏰ +${snoozeHours} год`, callbackData('snz', occurrenceId, snoozeHours))
        .text('⏰ Завтра', callbackData('snz', occurrenceId, 'tm'));
  }

  keyboard.row();
}

export function buildKeyboard(
  links: Link[],
  action?: { item: Item; occurrenceId: number },
): InlineKeyboard | undefined {
  const keyboard = new InlineKeyboard();

  addLinkRows(keyboard, links);

  if (action) {
    addActionRow(keyboard, action.item, action.occurrenceId);
  }

  const isEmpty = keyboard.inline_keyboard.every((row) => row.length === 0);

  return isEmpty ? undefined : keyboard;
}

/** Splits a long HTML message into Telegram-sized chunks on line boundaries. */
export function chunkText(text: string, size = 3800): string[] {
  const result: string[] = [];
  let current = '';

  for (const line of text.split('\n')) {
    if (current.length + line.length + 1 > size) {
      result.push(current);
      current = '';
    }

    current = current ? `${current}\n${line}` : line;
  }

  if (current) {
    result.push(current);
  }

  return result;
}
