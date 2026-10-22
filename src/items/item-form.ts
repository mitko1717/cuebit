import { UserError } from '../common/user-error';
import { KINDS, type ItemOptions, type Kind, type Link } from '../entities/types';

/** What /add and /edit accept — parsed from "ключ: значення" lines. */
export interface ItemForm {
  project?: string;
  kind?: Kind;
  when?: string;
  title?: string;
  body?: string;
  links: Link[];
  escalate?: boolean;
  emoji?: string;
  key?: string;
  options: ItemOptions;
  checkType?: string;
  checkConfig?: Record<string, unknown>;
  active?: boolean;
}

const FIELD_ALIASES: Record<string, string> = {
  project: 'project', проєкт: 'project', проект: 'project',
  kind: 'kind', тип: 'kind',
  when: 'when', коли: 'when',
  title: 'title', назва: 'title',
  body: 'body', текст: 'body',
  link: 'link', лінк: 'link', посилання: 'link',
  escalate: 'escalate', ескалація: 'escalate',
  emoji: 'emoji', емодзі: 'emoji',
  key: 'key', ключ: 'key',
  done: 'done', кнопка: 'done',
  snooze: 'snooze', відкласти: 'snooze',
  check: 'check', перевірка: 'check',
  config: 'config', конфіг: 'config',
  active: 'active', активна: 'active',
};

const KIND_ALIASES: Record<string, Kind> = {
  нагадування: 'reminder',
  задача: 'task',
  огляд: 'review',
  чекліст: 'checklist',
  справа: 'todo',
  автоперевірка: 'check',
  дайджест: 'digest',
};

export function resolveField(raw: string): string | null {
  return FIELD_ALIASES[raw.toLowerCase()] ?? null;
}

export function parseKind(raw: string): Kind {
  const value = raw.trim().toLowerCase();

  if ((KINDS as readonly string[]).includes(value)) {
    return value as Kind;
  }

  const alias = KIND_ALIASES[value];

  if (!alias) {
    throw new UserError(`Невідомий тип «${raw}». Є: ${KINDS.join(', ')}`);
  }

  return alias;
}

export function parseLink(raw: string): Link {
  const [first, second] = raw.split('|').map((part) => part.trim());
  const url = second ?? first;

  if (!url) {
    throw new UserError('Формат посилання: Назва | https://...');
  }

  const label = second ? first : url.replace(/^https?:\/\//, '').split('/')[0];

  return { label, url };
}

export function parseBool(raw: string): boolean {
  return ['так', 'yes', 'true', '1', 'on', '+'].includes(raw.trim().toLowerCase());
}

export function parseJsonObject(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value) as unknown;
    const isObject = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed);

    if (!isObject) {
      throw new Error('not an object');
    }

    return parsed as Record<string, unknown>;
  } catch {
    throw new UserError('конфіг має бути JSON-обʼєктом, напр.: {"url":"https://...","maxMs":3000}');
  }
}

type FieldSetter = (form: ItemForm, value: string, bodyLines: string[]) => void;

const FIELD_SETTERS: Record<string, FieldSetter> = {
  project: (form, value) => {
    form.project = value.toLowerCase();
  },
  kind: (form, value) => {
    form.kind = parseKind(value);
  },
  when: (form, value) => {
    form.when = value;
  },
  title: (form, value) => {
    form.title = value;
  },
  body: (_form, value, bodyLines) => {
    if (value) {
      bodyLines.push(value);
    }
  },
  link: (form, value) => {
    form.links.push(parseLink(value));
  },
  escalate: (form, value) => {
    form.escalate = parseBool(value);
  },
  emoji: (form, value) => {
    form.emoji = value;
  },
  key: (form, value) => {
    form.key = value;
  },
  done: (form, value) => {
    form.options.doneLabel = value;
  },
  snooze: (form, value) => {
    form.options.snoozeHours = Number(value) || 2;
  },
  check: (form, value) => {
    form.checkType = value;
  },
  config: (form, value) => {
    form.checkConfig = parseJsonObject(value);
  },
  active: (form, value) => {
    form.active = parseBool(value);
  },
};

/** Parses "ключ: значення" lines; text after "текст:" (and any unknown line) becomes the body. */
export function parseForm(text: string): ItemForm {
  const form: ItemForm = { links: [], options: {} };
  const bodyLines: string[] = [];
  let inBody = false;

  for (const line of text.split('\n')) {
    const match = /^\s*([\p{L}_]+)\s*:\s*(.*)$/u.exec(line);
    const field: string | null = match && !inBody ? resolveField(match[1]) : null;

    if (!match || !field) {
      if (inBody || line.trim()) {
        bodyLines.push(line);
        inBody = true;
      }

      continue;
    }

    inBody = field === 'body';
    FIELD_SETTERS[field](form, match[2].trim(), bodyLines);
  }

  const body = bodyLines.join('\n').trim();

  if (body) {
    form.body = body;
  }

  return form;
}
