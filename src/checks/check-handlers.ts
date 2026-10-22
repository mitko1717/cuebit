import { createHash } from 'node:crypto';
import pg from 'pg';
import { UserError } from '../common/user-error';
import { sslFor } from '../database/data-source';
import type { Messages } from '../i18n/i18n';
import { assertPublicUrl } from './url-guard';

export interface CheckResult {
  ok: boolean;
  text: string;
  /** When present, a change of this value (vs. the previous run) triggers an alert even if ok. */
  fingerprint?: string;
}

type Config = Record<string, unknown>;
type State = Record<string, unknown>;
export interface CheckContext {
  /** Admins may target private hosts and use server-side secrets. */
  trusted: boolean;
  /** Messages in the owner's language — results end up in their notifications. */
  m: Messages;
}

type CheckHandler = (config: Config, state: State, context: CheckContext) => Promise<CheckResult>;

const DEFAULT_TIMEOUT_MS = 15_000;

function str(config: Config, key: string, fallback?: string): string {
  const value = config[key] ?? fallback;
  if (typeof value !== 'string' || value === '') throw new UserError((m) => m.checks.notConfigured(key));

  return value;
}

function num(config: Config, key: string, fallback: number): number {
  const value = config[key];

  return typeof value === 'number' ? value : fallback;
}

function secretFromEnv(config: Config, key: string): string {
  const envName = str(config, key);
  const value = process.env[envName];
  if (!value) throw new UserError((m) => m.checks.envMissing(envName));

  return value;
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}

/** HTTP status + latency. config: url, expectStatus=200, maxMs=3000, contains? */
const http: CheckHandler = async (config, _state, context) => {
  const url = str(config, 'url');
  if (!context.trusted) await assertPublicUrl(url);

  const expectStatus = num(config, 'expectStatus', 200);
  const maxMs = num(config, 'maxMs', 3000);
  const contains = typeof config.contains === 'string' ? config.contains : null;
  const startedAt = Date.now();

  let response: Response;

  try {
    // Untrusted users: no redirects, so a public URL can't bounce into a private network.
    response = await fetchWithTimeout(url, { redirect: context.trusted ? 'follow' : 'manual' });
  } catch (error) {
    return { ok: false, text: context.m.checks.noResponse(url, (error as Error).name) };
  }

  const elapsed = Date.now() - startedAt;
  const body = contains ? await response.text() : '';
  const problems: string[] = [];

  if (response.status !== expectStatus) problems.push(context.m.checks.status(response.status));
  if (elapsed > maxMs) problems.push(context.m.checks.slow(elapsed, maxMs));
  if (contains && !body.includes(contains)) problems.push(context.m.checks.missingText(contains));

  const summary = problems.length > 0 ? problems.join(', ') : context.m.checks.okSummary(response.status, elapsed);

  return { ok: problems.length === 0, text: `${url} → ${summary}` };
};

/** Telegram getWebhookInfo. config: tokenEnv, maxErrorAgeMinutes=60. Alerts on recent errors and URL change. */
const telegramWebhook: CheckHandler = async (config, _state, context) => {
  const token = secretFromEnv(config, 'tokenEnv');
  const maxAgeMinutes = num(config, 'maxErrorAgeMinutes', 60);
  const response = await fetchWithTimeout(`https://api.telegram.org/bot${token}/getWebhookInfo`);
  const payload = (await response.json()) as {
    ok: boolean;
    description?: string;
    result?: { url: string; pending_update_count: number; last_error_date?: number; last_error_message?: string };
  };

  if (!payload.ok || !payload.result) return { ok: false, text: `getWebhookInfo: ${payload.description ?? response.status}` };

  const info = payload.result;
  const host = info.url ? new URL(info.url).host : context.m.checks.webhookNotSet;
  const errorAgeMinutes = info.last_error_date ? (Date.now() / 1000 - info.last_error_date) / 60 : Infinity;
  const hasRecentError = errorAgeMinutes <= maxAgeMinutes;
  // Hash, not the raw URL: webhook URLs may carry a secret path.
  const fingerprint = createHash('sha256').update(info.url).digest('hex').slice(0, 16);
  const lines = [context.m.checks.webhook(host), context.m.checks.queue(info.pending_update_count)];

  if (hasRecentError) lines.push(context.m.checks.webhookError(Math.round(errorAgeMinutes), info.last_error_message ?? ''));

  return { ok: !hasRecentError && Boolean(info.url), text: lines.join('\n'), fingerprint };
};

/** RSS/Atom feed. config: url, match? (regex on titles). Alerts on new entries. */
const rss: CheckHandler = async (config, state, context) => {
  const url = str(config, 'url');

  if (!context.trusted) await assertPublicUrl(url);

  const matcher = typeof config.match === 'string' ? new RegExp(config.match, 'i') : null;
  const response = await fetchWithTimeout(url, { redirect: context.trusted ? 'follow' : 'manual' });
  if (!response.ok) return { ok: false, text: `${url} → ${context.m.checks.status(response.status)}` };

  const xml = await response.text();
  const entries = parseFeed(xml).filter((entry) => !matcher || matcher.test(entry.title));
  if (entries.length === 0) return { ok: true, text: context.m.checks.noEntries, fingerprint: 'empty' };

  const previous = state.fingerprint as string | undefined;
  const previousIndex = entries.findIndex((entry) => entry.id === previous);
  const fresh = previousIndex === -1 ? entries.slice(0, 3) : entries.slice(0, previousIndex);
  const text = fresh.map((entry) => `• ${entry.title}${entry.link ? `\n  ${entry.link}` : ''}`).join('\n');

  return { ok: true, text, fingerprint: entries[0].id };
};

interface FeedEntry {
  id: string;
  title: string;
  link: string;
}

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function tag(block: string, name: string): string {
  const match = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(block);

  return match ? decodeXml(match[1]) : '';
}

export function parseFeed(xml: string): FeedEntry[] {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];

  return blocks.map((block) => {
    const atomLink = /<link[^>]*href="([^"]+)"/i.exec(block)?.[1] ?? '';
    const link = tag(block, 'link') || atomLink;
    const title = tag(block, 'title');
    const id = tag(block, 'guid') || tag(block, 'id') || link || title;

    return { id, title, link };
  });
}

/**
 * One numeric value from a SQL query (read-only connection recommended).
 * config: urlEnv, query, alertIf: { op: lt|lte|gt|gte|eq|ne, value }, label?
 */
const sql: CheckHandler = async (config, _state, context) => {
  const connectionString = secretFromEnv(config, 'urlEnv');
  const query = str(config, 'query');
  const alertIf = config.alertIf as { op: string; value: number } | undefined;
  const label = typeof config.label === 'string' ? config.label : context.m.checks.defaultLabel;

  if (!alertIf) throw new UserError((m) => m.checks.notConfigured('alertIf'));

  const client = new pg.Client({
    connectionString,
    ssl: sslFor(connectionString),
    statement_timeout: DEFAULT_TIMEOUT_MS,
  });

  await client.connect();

  try {
    const { rows } = await client.query(query);
    const firstValue = rows[0] ? Object.values(rows[0])[0] : null;
    const value = Number(firstValue);
    const triggered = compare(value, alertIf.op, alertIf.value);
    return { ok: !triggered, text: `${label}: ${value}` };
  } finally {
    await client.end();
  }
};

const COMPARATORS: Record<string, (value: number, threshold: number) => boolean> = {
  lt: (value, threshold) => value < threshold,
  lte: (value, threshold) => value <= threshold,
  gt: (value, threshold) => value > threshold,
  gte: (value, threshold) => value >= threshold,
  eq: (value, threshold) => value === threshold,
  ne: (value, threshold) => value !== threshold,
};

function compare(value: number, op: string, threshold: number): boolean {
  const comparator = COMPARATORS[op];
  if (!comparator) throw new UserError((m) => m.checks.unknownOp(op, Object.keys(COMPARATORS).join(', ')));

  return comparator(value, threshold);
}

const CHECK_HANDLERS: Record<string, CheckHandler> = {
  http,
  telegram_webhook: telegramWebhook,
  rss,
  sql,
};

/** These read secrets from the server env — only the instance admin may use them. */
const ADMIN_ONLY_CHECKS = new Set(['telegram_webhook', 'sql']);

export const CHECK_TYPES = Object.keys(CHECK_HANDLERS);

export function isAdminOnlyCheck(type: string): boolean {
  return ADMIN_ONLY_CHECKS.has(type);
}

export async function runCheckHandler(
  type: string,
  config: Config,
  state: State,
  context: CheckContext,
): Promise<CheckResult> {
  const handler = CHECK_HANDLERS[type];
  if (!handler) return { ok: false, text: context.m.checks.unknownType(type, CHECK_TYPES.join(', ')) };

  try {
    if (isAdminOnlyCheck(type) && !context.trusted) throw new UserError((m) => m.checks.adminOnly);

    return await handler(config, state, context);
  } catch (error) {
    const reason = error instanceof UserError ? error.render(context.m) : (error as Error).message;
    return { ok: false, text: context.m.checks.failed(reason) };
  }
}
