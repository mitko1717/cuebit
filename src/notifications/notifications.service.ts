import { Injectable, Logger } from '@nestjs/common';
import { DateTime } from 'luxon';
import { ChecksService, type CheckAlert } from '../checks/checks.service';
import {
  bodyWithTextLinks,
  buildKeyboard,
  buildText,
  escapeHtml,
  itemHeader,
  KIND_EMOJI,
} from '../common/render';
import { formatLocal, nextMorning } from '../common/schedule';
import { UserError } from '../common/user-error';
import type { Item } from '../entities/item.entity';
import type { Occurrence } from '../entities/occurrence.entity';
import type { User } from '../entities/user.entity';
import { ItemsService } from '../items/items.service';
import { RecipientGoneError, TelegramService } from '../telegram/telegram.service';
import { UsersService } from '../users/users.service';
import { OccurrencesService } from './occurrences.service';
import { PlanService } from './plan.service';

const MAX_SEND_ATTEMPTS = 3;
const SERVICE_KINDS = new Set(['check', 'digest']);

/** Sends notifications, reacts to buttons, re-sends snoozed and unfinished ones. */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly items: ItemsService,
    private readonly occurrences: OccurrencesService,
    private readonly checks: ChecksService,
    private readonly plan: PlanService,
    private readonly users: UsersService,
    private readonly telegram: TelegramService,
  ) {}

  // ---------- scheduler entry points ----------

  async processDue(now: Date): Promise<number> {
    const items = await this.items.claimDue(now);

    for (const item of items) {
      await this.safely(`item ${item.id}`, () => this.runItem(item, item.user!, now));
    }

    return items.length;
  }

  async processSnoozed(now: Date): Promise<void> {
    for (const occurrence of await this.occurrences.dueSnoozed(now)) {
      await this.safely(`snooze ${occurrence.id}`, () => this.resend(occurrence, '⏰ Відкладене нагадування', { snoozeUntil: null }));
    }
  }

  async processEscalations(now: Date): Promise<void> {
    for (const occurrence of await this.occurrences.dueEscalations(now)) {
      const sentAt = occurrence.sentAt ?? occurrence.createdAt;
      const prefix = (item: Item) => `🔁 Нагадую ще раз · від ${formatLocal(sentAt, item.timezone)}`;

      await this.safely(`escalation ${occurrence.id}`, () => this.resend(occurrence, prefix, { escalatedAt: now }));
    }
  }

  async retryFailedSends(): Promise<void> {
    for (const occurrence of await this.occurrences.failedSends(MAX_SEND_ATTEMPTS)) {
      await this.safely(`retry ${occurrence.id}`, async () => {
        const item = await this.items.findWithRelations(occurrence.itemId);
        const isRegular = item && !SERVICE_KINDS.has(item.kind) && !item.user!.blockedAt;

        if (!isRegular) {
          await this.occurrences.update(occurrence, { status: 'missed' });

          return;
        }

        await this.deliver(occurrence, item, item.user!);
      });
    }
  }

  private async safely(label: string, action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.logger.error(`[${label}] ${(error as Error).message}`, (error as Error).stack);
    }
  }

  // ---------- items ----------

  async runItem(item: Item, user: User, now = new Date()): Promise<void> {
    if (item.kind === 'check') {
      await this.runCheck(item, user, now);

      return;
    }

    if (item.kind === 'digest') {
      await this.sendDigest(item, user, now);

      return;
    }

    await this.fire(item, user);
  }

  /** Sends a new occurrence; earlier unfinished ones of the same item are marked missed. */
  async fire(item: Item, user: User, prefix?: string): Promise<Occurrence> {
    for (const open of await this.occurrences.open(item.id)) {
      await this.occurrences.update(open, { status: 'missed' });
      await this.finalize(open, item, '⌛ Пропущено — прийшло нове');
    }

    const occurrence = await this.occurrences.create(user.id, item.id, itemHeader(item));

    await this.deliver(occurrence, item, user, prefix);

    return occurrence;
  }

  private escalateAt(item: Item, user: User, sentAt: Date): Date | null {
    const allowed = item.escalate && !SERVICE_KINDS.has(item.kind);

    if (!allowed) {
      return null;
    }

    const candidate = nextMorning(sentAt, item.timezone, user.escalateHour, 0);
    const collidesWithNextRun = item.nextRunAt !== null && item.nextRunAt.getTime() <= candidate.getTime();

    return collidesWithNextRun ? null : candidate;
  }

  private async deliver(occurrence: Occurrence, item: Item, user: User, prefix?: string): Promise<boolean> {
    const body = bodyWithTextLinks(item.body, item.links);
    const text = buildText({ header: itemHeader(item), body, prefix });
    const keyboard = buildKeyboard(item.links, { item, occurrenceId: occurrence.id });
    const sentAt = new Date();

    try {
      const messageId = await this.telegram.send(user.chatId, text, keyboard);

      await this.occurrences.update(occurrence, {
        status: 'sent',
        text,
        chatId: user.chatId,
        messageId,
        sentAt: occurrence.sentAt ?? sentAt,
        escalateAt: occurrence.escalatedAt ? null : this.escalateAt(item, user, sentAt),
        attempts: occurrence.attempts + 1,
      });

      return true;
    } catch (error) {
      await this.occurrences.update(occurrence, { status: 'error', attempts: occurrence.attempts + 1 });
      await this.handleSendError(user, error);

      return false;
    }
  }

  private async resend(
    occurrence: Occurrence,
    prefix: string | ((item: Item) => string),
    patch: Partial<Occurrence>,
  ): Promise<void> {
    const item = await this.items.findWithRelations(occurrence.itemId);

    if (!item || item.user!.blockedAt) {
      return;
    }

    await this.finalize(occurrence, item, '⤵️ Нагадав ще раз нижче');
    await this.occurrences.update(occurrence, patch);
    const prefixText = typeof prefix === 'function' ? prefix(item) : prefix;

    await this.deliver(occurrence, item, item.user!, prefixText);
  }

  private async handleSendError(user: User, error: unknown): Promise<void> {
    if (error instanceof RecipientGoneError) {
      this.logger.warn(`user ${user.id} is unreachable: ${error.message}`);
      await this.users.markBlocked(user.id);

      return;
    }

    throw error;
  }

  /** Appends a status line to a sent message and keeps only its link buttons. */
  async finalize(occurrence: Occurrence, item: Item, statusLine: string): Promise<void> {
    if (!occurrence.chatId || !occurrence.messageId) {
      return;
    }

    const text = `${occurrence.text}\n\n<i>${escapeHtml(statusLine)}</i>`;

    await this.telegram.edit(occurrence.chatId, occurrence.messageId, text, buildKeyboard(item.links));
  }

  // ---------- user actions ----------

  async act(user: User, occurrenceId: number, action: string, arg?: string): Promise<string> {
    const occurrence = await this.occurrences.find(user.id, occurrenceId);
    const item = occurrence ? await this.items.findWithRelations(occurrence.itemId) : null;

    if (!occurrence || !item) {
      return 'Не знайдено (видалено?)';
    }

    const now = new Date();
    const time = formatLocal(now, user.timezone, 'HH:mm');

    switch (action) {
      case 'done': {
        await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
        await this.items.markOneOffDone(item, now);
        await this.finalize(occurrence, item, `✅ Зроблено · ${time}`);

        return 'Зроблено ✅';
      }

      case 'snz': {
        const until = this.snoozeUntil(arg, now, user);
        const label = formatLocal(until, user.timezone);

        await this.occurrences.update(occurrence, { status: 'snoozed', snoozeUntil: until, actedAt: now });
        await this.finalize(occurrence, item, `⏰ Відкладено до ${label}`);

        return `Нагадаю ${label}`;
      }

      case 'prob': {
        await this.occurrences.update(occurrence, { status: 'problem', actedAt: now });
        await this.finalize(occurrence, item, `⚠️ Є проблема · ${time} — відповідай на це повідомлення, щоб записати деталі`);

        return 'Записав як проблему';
      }

      case 'ack': {
        await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
        await this.finalize(occurrence, item, `👀 Взяв у роботу · ${time}`);

        return 'Ок';
      }

      case 'mute': {
        const hours = Number(arg) || 3;
        const until = DateTime.fromJSDate(now).plus({ hours }).toJSDate();
        const label = formatLocal(until, user.timezone);

        await this.items.setMute(item, until);
        await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
        await this.finalize(occurrence, item, `🔕 Тиша до ${label}`);

        return `Тиша до ${label}`;
      }

      default:
        throw new UserError('Невідома дія');
    }
  }

  private snoozeUntil(arg: string | undefined, now: Date, user: User): Date {
    if (arg === 'tm') {
      return DateTime.fromJSDate(now)
        .setZone(user.timezone)
        .plus({ days: 1 })
        .set({ hour: user.defaultHour, minute: 0, second: 0, millisecond: 0 })
        .toJSDate();
    }

    const hours = Number(arg) || 2;

    return DateTime.fromJSDate(now).plus({ hours }).toJSDate();
  }

  /** Closes all open occurrences of an item and the item itself if it is a one-off. */
  async complete(user: User, item: Item): Promise<void> {
    for (const occurrence of await this.occurrences.open(item.id)) {
      await this.act(user, occurrence.id, 'done');
    }

    await this.items.markOneOffDone(item, new Date());
  }

  // ---------- checks ----------

  async runCheck(item: Item, user: User, now = new Date()) {
    const outcome = await this.checks.evaluate(item, user, now);

    if (!outcome.muted) {
      for (const alert of outcome.alerts) {
        await this.sendCheckAlert(item, user, alert);
      }
    }

    return outcome.result;
  }

  private async sendCheckAlert(item: Item, user: User, alert: CheckAlert): Promise<void> {
    const header = itemHeader(item);
    const occurrence = await this.occurrences.create(user.id, item.id, header);
    const text = buildText({ header, body: alert.text, prefix: alert.prefix });
    const action = alert.needsAction ? { item, occurrenceId: occurrence.id } : undefined;

    try {
      const messageId = await this.telegram.send(user.chatId, text, buildKeyboard(item.links, action));

      await this.occurrences.update(occurrence, {
        status: alert.needsAction ? 'sent' : 'info',
        text,
        chatId: user.chatId,
        messageId,
        sentAt: new Date(),
        attempts: 1,
      });
    } catch (error) {
      // Not retried: the next check run decides again.
      await this.occurrences.update(occurrence, { status: 'missed', text, attempts: MAX_SEND_ATTEMPTS });
      await this.handleSendError(user, error);
    }
  }

  // ---------- digest ----------

  async sendDigest(item: Item, user: User, now = new Date()): Promise<void> {
    const header = `${item.emoji || KIND_EMOJI.digest} ${item.title} · ${formatLocal(now, user.timezone, 'cccc dd.MM')}`;
    const sections = [
      `<b>${escapeHtml(header)}</b>`,
      await this.plan.plan(user, now, 1),
      await this.plan.openList(user),
      await this.plan.checksSummary(user),
      item.body ? escapeHtml(item.body) : '',
    ];
    const text = sections.filter(Boolean).join('\n\n');
    const occurrence = await this.occurrences.create(user.id, item.id, header);

    try {
      const messageId = await this.telegram.send(user.chatId, text, buildKeyboard(item.links));

      await this.occurrences.update(occurrence, {
        status: 'info',
        text,
        chatId: user.chatId,
        messageId,
        sentAt: new Date(),
        attempts: 1,
      });
    } catch (error) {
      await this.occurrences.update(occurrence, { status: 'missed', text, attempts: MAX_SEND_ATTEMPTS });
      await this.handleSendError(user, error);
    }
  }
}
