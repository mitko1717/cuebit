import { en } from './en';
import { uk } from './uk';

export type Messages = typeof uk;

export const LANGS = ['uk', 'en'] as const;

export type Lang = (typeof LANGS)[number];

export const DEFAULT_LANG: Lang = 'uk';

const CATALOG: Record<Lang, Messages> = { uk, en };

export function messages(lang: string | null | undefined): Messages {
  return CATALOG[lang as Lang] ?? CATALOG[DEFAULT_LANG];
}

export function isLang(value: string): value is Lang {
  return (LANGS as readonly string[]).includes(value);
}

/** Client languages that get the Ukrainian interface; everyone else gets English. */
const UKRAINIAN_CLIENTS = ['uk', 'ru'];

/** Telegram `language_code` → bot language. */
export function langFromTelegram(code: string | undefined): Lang {
  const base = code?.toLowerCase().split('-')[0] ?? '';

  return UKRAINIAN_CLIENTS.includes(base) ? 'uk' : 'en';
}

/** A message that is rendered in the reader's language at the moment it is shown. */
export type Translate = (m: Messages) => string;
