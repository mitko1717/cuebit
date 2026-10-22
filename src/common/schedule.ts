import { CronExpressionParser } from 'cron-parser';
import { UserError } from './user-error';
import { DateTime } from 'luxon';

export type ParsedWhen =
  | { type: 'cron'; cron: string }
  | { type: 'once'; runAt: Date }
  | { type: 'none' };

export interface ParseContext {
  tz: string;
  now?: Date;
  defaultHour?: number;
}

const WEEKDAYS: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
  нд: 0, пн: 1, вт: 2, ср: 3, чт: 4, пт: 5, сб: 6,
};

const NONE_WORDS = ['', '-', 'none', 'manual', 'без дати', 'вручну'];
const DAILY_WORDS = ['daily', 'щодня'];
const HOURLY_WORDS = ['hourly', 'щогодини'];
const WEEKDAYS_WORDS = ['weekdays', 'будні'];
const MONTHLY_WORDS = ['monthly', 'щомісяця'];
const YEARLY_WORDS = ['yearly', 'щороку'];
const EVERY_WORDS = ['every', 'кожні', 'кожну', 'кожен'];
const TODAY_WORDS = ['today', 'сьогодні'];
const TOMORROW_WORDS = ['tomorrow', 'завтра'];

const TIME_RE = /^(\d{1,2}):(\d{2})$/;
const CRON_RE = /^(\S+\s+){4}\S+$/;
const DURATION_RE = /^\+?(\d+)\s*(m|min|хв|h|год|г|d|д|дн|днів|w|тиж)$/;

export class ScheduleError extends UserError {}

export function parseWhen(input: string, ctx: ParseContext): ParsedWhen {
  const text = input.trim().toLowerCase().replace(/\s+/g, ' ');

  if (NONE_WORDS.includes(text)) {
    return { type: 'none' };
  }

  if (text.startsWith('cron ')) {
    return { type: 'cron', cron: validateCron(text.slice(5).trim(), ctx.tz) };
  }

  if (CRON_RE.test(text) && /^[\d*/,\-\sa-z]+$/.test(text) && !text.includes(':')) {
    return { type: 'cron', cron: validateCron(text, ctx.tz) };
  }

  const recurring = parseRecurring(text, ctx);

  if (recurring) {
    return { type: 'cron', cron: validateCron(recurring, ctx.tz) };
  }

  const runAt = parseOnce(text, ctx);

  if (runAt) {
    return { type: 'once', runAt };
  }

  throw new ScheduleError(`Не розумію «${input}». Приклади: щодня 9:00 · пт 17:00 · пн,чт 11:00 · щомісяця 1 10:00 · щогодини · кожні 3год · 2026-10-24 10:00 · завтра · 2год`);
}

function parseRecurring(text: string, ctx: ParseContext): string | null {
  const [head, ...rest] = text.split(' ');
  const tail = rest.join(' ');

  if (HOURLY_WORDS.includes(text)) {
    return '0 * * * *';
  }

  if (EVERY_WORDS.includes(head)) {
    return everyToCron(tail);
  }

  if (DAILY_WORDS.includes(head)) {
    const { hour, minute } = parseTimeOrDefault(tail, ctx);

    return `${minute} ${hour} * * *`;
  }

  if (WEEKDAYS_WORDS.includes(head)) {
    const { hour, minute } = parseTimeOrDefault(tail, ctx);

    return `${minute} ${hour} * * 1-5`;
  }

  if (MONTHLY_WORDS.includes(head)) {
    const [days, ...timeParts] = rest;
    const dayList = parseNumberList(days, 1, 31, 'день місяця');
    const { hour, minute } = parseTimeOrDefault(timeParts.join(' '), ctx);

    return `${minute} ${hour} ${dayList} * *`;
  }

  if (YEARLY_WORDS.includes(head)) {
    const [date, ...timeParts] = rest;
    const match = /^(\d{1,2})\.(\d{1,2})$/.exec(date ?? '');

    if (!match) {
      throw new ScheduleError('Для «щороку» вкажи дату як ДД.ММ, напр.: щороку 19.09 10:00');
    }

    const { hour, minute } = parseTimeOrDefault(timeParts.join(' '), ctx);

    return `${minute} ${hour} ${Number(match[1])} ${Number(match[2])} *`;
  }

  const weekdays = parseWeekdays(head);

  if (weekdays) {
    const { hour, minute } = parseTimeOrDefault(tail, ctx);

    return `${minute} ${hour} * * ${weekdays}`;
  }

  return null;
}

function everyToCron(tail: string): string {
  const match = DURATION_RE.exec(tail.replace(/\s+/g, ''));

  if (!match) {
    throw new ScheduleError('Приклад: кожні 10хв · кожні 2год');
  }

  const amount = Number(match[1]);
  const unit = unitOf(match[2]);

  if (unit === 'm' && amount >= 1 && amount < 60) {
    return `*/${amount} * * * *`;
  }

  if (unit === 'h' && amount >= 1 && amount < 24) {
    return `0 */${amount} * * *`;
  }

  throw new ScheduleError('«кожні» підтримує 1–59 хв або 1–23 год');
}

function parseWeekdays(token: string): string | null {
  const parts = token.split(/[,+]/).filter(Boolean);

  if (parts.length === 0 || !parts.every((part) => part in WEEKDAYS)) {
    return null;
  }

  const numbers = parts.map((part) => WEEKDAYS[part]);

  return [...new Set(numbers)].sort().join(',');
}

function parseNumberList(token: string | undefined, min: number, max: number, label: string): string {
  const parts = (token ?? '').split(',').filter(Boolean);
  const numbers = parts.map(Number);
  const valid = numbers.length > 0 && numbers.every((n) => Number.isInteger(n) && n >= min && n <= max);

  if (!valid) {
    throw new ScheduleError(`Некоректний ${label}: «${token ?? ''}»`);
  }

  return numbers.join(',');
}

function parseTimeOrDefault(text: string, ctx: ParseContext): { hour: number; minute: number } {
  const trimmed = text.trim();

  if (!trimmed) {
    return { hour: ctx.defaultHour ?? 10, minute: 0 };
  }

  const time = parseTime(trimmed);

  if (!time) {
    throw new ScheduleError(`Некоректний час «${trimmed}», формат ГГ:ХХ`);
  }

  return time;
}

function parseTime(text: string): { hour: number; minute: number } | null {
  const match = TIME_RE.exec(text.trim());

  if (!match) {
    return null;
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour > 23 || minute > 59) {
    return null;
  }

  return { hour, minute };
}

function unitOf(raw: string): 'm' | 'h' | 'd' | 'w' {
  if (['m', 'min', 'хв'].includes(raw)) {
    return 'm';
  }

  if (['h', 'год', 'г'].includes(raw)) {
    return 'h';
  }

  if (['w', 'тиж'].includes(raw)) {
    return 'w';
  }

  return 'd';
}

function parseOnce(text: string, ctx: ParseContext): Date | null {
  const now = DateTime.fromJSDate(ctx.now ?? new Date()).setZone(ctx.tz);
  const [head, ...rest] = text.split(' ');
  const tail = rest.join(' ');

  const duration = DURATION_RE.exec(text.replace(/\s+/g, ''));

  if (duration) {
    const amount = Number(duration[1]);
    const unitMap = { m: 'minutes', h: 'hours', d: 'days', w: 'weeks' } as const;
    const unit = unitMap[unitOf(duration[2])];

    return now.plus({ [unit]: amount }).toJSDate();
  }

  if (TODAY_WORDS.includes(head) || TOMORROW_WORDS.includes(head)) {
    const { hour, minute } = parseTimeOrDefault(tail, ctx);
    const dayOffset = TOMORROW_WORDS.includes(head) ? 1 : 0;

    return now.plus({ days: dayOffset }).set({ hour, minute, second: 0, millisecond: 0 }).toJSDate();
  }

  const onlyTime = parseTime(text);

  if (onlyTime) {
    let target = now.set({ ...onlyTime, second: 0, millisecond: 0 });

    if (target <= now) {
      target = target.plus({ days: 1 });
    }

    return target.toJSDate();
  }

  const date = parseDate(head, now);

  if (date) {
    const { hour, minute } = parseTimeOrDefault(tail, ctx);
    const target = DateTime.fromObject({ ...date, hour, minute }, { zone: ctx.tz });

    if (!target.isValid) {
      throw new ScheduleError(`Некоректна дата «${head}»`);
    }

    return target.toJSDate();
  }

  return null;
}

function parseDate(token: string, now: DateTime): { year: number; month: number; day: number } | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(token);

  if (iso) {
    return { year: Number(iso[1]), month: Number(iso[2]), day: Number(iso[3]) };
  }

  const dotted = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/.exec(token);

  if (!dotted) {
    return null;
  }

  const day = Number(dotted[1]);
  const month = Number(dotted[2]);

  if (dotted[3]) {
    return { year: Number(dotted[3]), month, day };
  }

  // No year: the nearest future date.
  const thisYear = DateTime.fromObject({ year: now.year, month, day }, { zone: now.zoneName ?? undefined });
  const year = thisYear.endOf('day') < now ? now.year + 1 : now.year;

  return { year, month, day };
}

export function validateCron(expression: string, tz: string): string {
  try {
    CronExpressionParser.parse(expression, { tz });
  } catch (error) {
    throw new ScheduleError(`Некоректний cron «${expression}»: ${(error as Error).message}`);
  }

  return expression;
}

export function nextCronRun(expression: string, tz: string, after: Date): Date {
  const parsed = CronExpressionParser.parse(expression, { tz, currentDate: after });

  return parsed.next().toDate();
}

/** All runs of a cron expression in [from, to). Capped to avoid runaway loops for "every minute". */
export function cronRunsBetween(expression: string, tz: string, from: Date, to: Date, limit = 50): Date[] {
  const parsed = CronExpressionParser.parse(expression, {
    tz,
    currentDate: new Date(from.getTime() - 1000),
    endDate: to,
  });
  const runs: Date[] = [];

  while (runs.length < limit && parsed.hasNext()) {
    runs.push(parsed.next().toDate());
  }

  return runs;
}

/** First run of a parsed schedule strictly after `after` (null for undated items). */
export function firstRun(parsed: ParsedWhen, tz: string, after: Date): Date | null {
  if (parsed.type === 'cron') {
    return nextCronRun(parsed.cron, tz, after);
  }

  if (parsed.type === 'once') {
    return parsed.runAt;
  }

  return null;
}

/** Next morning at hour:minute in tz, at least `minGapHours` after `from`. */
export function nextMorning(from: Date, tz: string, hour: number, minute: number, minGapHours = 4): Date {
  const start = DateTime.fromJSDate(from).setZone(tz);
  const earliest = start.plus({ hours: minGapHours });
  let target = start.set({ hour, minute, second: 0, millisecond: 0 });

  while (target < earliest) {
    target = target.plus({ days: 1 });
  }

  return target.toJSDate();
}

export function formatLocal(date: Date, tz: string, format = 'dd.MM HH:mm'): string {
  return DateTime.fromJSDate(date).setZone(tz).setLocale('uk').toFormat(format);
}
