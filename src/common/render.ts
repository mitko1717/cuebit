import { InlineKeyboard } from 'grammy';
import type { Item } from '../entities/item.entity';
import type { Kind, Link } from '../entities/types';
import type { Messages } from '../i18n/i18n';

export const KIND_EMOJI: Record<Kind, string> = {
  reminder: '🔔',
  task: '📝',
  review: '📈',
  checklist: '☑️',
  todo: '📌',
  check: '🚨',
  digest: '☀️',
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

  if (parts.prefix) blocks.push(`<i>${escapeHtml(parts.prefix)}</i>`);

  blocks.push(`<b>${escapeHtml(parts.header)}</b>`);

  if (parts.body.trim()) blocks.push(escapeHtml(parts.body.trim()));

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
  if (textLinks.length === 0) return body;

  const lines = textLinks.map((link) => `• ${link.label}: ${link.url}`);

  return `${body}\n\n${lines.join('\n')}`.trim();
}

export function callbackData(action: string, occurrenceId: number, arg?: string | number): string {
  const parts = ['a', action, String(occurrenceId)];
  if (arg !== undefined) parts.push(String(arg));

  return parts.join(':');
}

function addLinkRows(keyboard: InlineKeyboard, links: Link[]): void {
  const buttonLinks = links.filter((link) => isButtonUrl(link.url));

  buttonLinks.forEach((link, index) => {
    keyboard.url(link.label, link.url);

    const isRowEnd = index % 2 === 1;
    if (isRowEnd) keyboard.row();
  });

  if (buttonLinks.length % 2 === 1) keyboard.row();
}

function addActionRow(keyboard: InlineKeyboard, action: KeyboardAction): void {
  const { item, occurrenceId, m } = action;
  const doneLabel = item.options?.doneLabel;
  const snoozeHours = item.options?.snoozeHours ?? 2;

  switch (item.kind) {
    case 'check':
      keyboard
        .text(m.buttons.take, callbackData('ack', occurrenceId))
        .text(m.buttons.mute3h, callbackData('mute', occurrenceId, 3))
        .text(m.buttons.mute1d, callbackData('mute', occurrenceId, 24));
      break;

    case 'review':
      keyboard
        .text(doneLabel ?? m.buttons.reviewed, callbackData('done', occurrenceId))
        .text(m.buttons.tomorrow, callbackData('snz', occurrenceId, 'tm'))
        .text(m.buttons.problem, callbackData('prob', occurrenceId));
      break;

    case 'checklist':
      keyboard
        .text(doneLabel ?? m.buttons.ok, callbackData('done', occurrenceId))
        .text(m.buttons.problem, callbackData('prob', occurrenceId))
        .text(m.buttons.tomorrow, callbackData('snz', occurrenceId, 'tm'));
      break;

    case 'digest':
      return;

    default:
      keyboard
        .text(doneLabel ?? m.buttons.done, callbackData('done', occurrenceId))
        .text(m.buttons.snoozeHours(snoozeHours), callbackData('snz', occurrenceId, snoozeHours))
        .text(m.buttons.tomorrow, callbackData('snz', occurrenceId, 'tm'));
  }

  keyboard.row();
}

export interface KeyboardAction {
  item: Item;
  occurrenceId: number;
  m: Messages;
}

export function buildKeyboard(links: Link[], action?: KeyboardAction): InlineKeyboard | undefined {
  const keyboard = new InlineKeyboard();

  addLinkRows(keyboard, links);

  if (action) addActionRow(keyboard, action);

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

  if (current) result.push(current);

  return result;
}
