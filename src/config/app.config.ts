import { registerAs } from '@nestjs/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env ${name}`);

  return value;
}

function numberList(raw: string | undefined): number[] {
  const parts = (raw ?? '').split(',').map((part) => part.trim()).filter(Boolean);

  return parts.map(Number).filter(Number.isFinite);
}

export const appConfig = registerAs('app', () => ({
  botToken: required('BOT_TOKEN'),
  databaseUrl: required('DATABASE_URL'),
  /** Telegram ids with admin rights: secret-based checks, /stats. */
  adminIds: numberList(process.env.ADMIN_IDS),
  /** Open registration: anyone who presses /start gets their own space. */
  registrationOpen: (process.env.REGISTRATION_OPEN ?? 'true') !== 'false',
  /** Scheduler granularity. Default: top of every hour. */
  tickCron: process.env.TICK_CRON || '0 * * * *',
  defaultTimezone: process.env.DEFAULT_TIMEZONE || 'Europe/Kyiv',
  maxItemsPerUser: Number(process.env.MAX_ITEMS_PER_USER || 300),
  maxContextChars: Number(process.env.MAX_CONTEXT_CHARS || 50_000),
  /** Run-once mode (Railway cron): handle queued updates, run one tick, exit. No polling, no in-process cron. */
  runOnce: process.env.RUN_ONCE === 'true',
  /** Long polling by default; set to run several web instances behind a webhook later. */
  pollingEnabled: process.env.RUN_ONCE !== 'true' && (process.env.BOT_POLLING ?? 'true') !== 'false',
  port: Number(process.env.PORT || 3000),
}));

export type AppConfig = ReturnType<typeof appConfig>;
