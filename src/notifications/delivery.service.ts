import { Injectable, Logger } from '@nestjs/common';
import type { InlineKeyboard } from 'grammy';
import { bodyWithTextLinks, buildKeyboard, buildText, escapeHtml, itemHeader } from '../common/render';
import { nextMorning } from '../common/schedule';
import type { Item } from '../entities/item.entity';
import type { Occurrence } from '../entities/occurrence.entity';
import type { OccurrenceStatus } from '../entities/types';
import type { User } from '../entities/user.entity';
import { messages } from '../i18n/i18n';
import { RecipientGoneError, TelegramService } from '../telegram/telegram.service';
import { UsersService } from '../users/users.service';
import { MAX_SEND_ATTEMPTS, SERVICE_KINDS } from './notification.constants';
import { OccurrencesService } from './occurrences.service';

export interface RecordedMessage {
  header: string;
  text: string;
  status: OccurrenceStatus;
  keyboard: (occurrenceId: number) => InlineKeyboard | undefined;
}

/** Puts notifications into Telegram and keeps occurrences in sync with what was sent. */
@Injectable()
export class DeliveryService {
  private readonly logger = new Logger(DeliveryService.name);

  constructor(
    private readonly occurrences: OccurrencesService,
    private readonly users: UsersService,
    private readonly telegram: TelegramService,
  ) {}

  /** Sends a new occurrence; earlier unfinished ones of the same item are marked missed. */
  async fire(item: Item, user: User, prefix?: string): Promise<Occurrence> {
    for (const open of await this.occurrences.open(item.id)) {
      await this.occurrences.update(open, { status: 'missed' });
      await this.finalize(open, item, messages(user.language).delivery.missed);
    }

    const occurrence = await this.occurrences.create(user.id, item.id, itemHeader(item));

    await this.deliver(occurrence, item, user, prefix);

    return occurrence;
  }

  /** Sends (or re-sends) an occurrence of a regular item with action buttons. */
  async deliver(occurrence: Occurrence, item: Item, user: User, prefix?: string): Promise<boolean> {
    const body = bodyWithTextLinks(item.body, item.links);
    const text = buildText({ header: itemHeader(item), body, prefix });
    const m = messages(user.language);
    const keyboard = buildKeyboard(item.links, { item, occurrenceId: occurrence.id, m });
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

  /** Closes the previous message of an occurrence and sends it again below. */
  async resend(occurrence: Occurrence, item: Item, user: User, prefix: string, patch: Partial<Occurrence>): Promise<void> {
    await this.finalize(occurrence, item, messages(user.language).delivery.resentBelow);
    await this.occurrences.update(occurrence, patch);
    await this.deliver(occurrence, item, user, prefix);
  }

  /** One-shot message (digest, check alert): recorded for history, never retried. */
  async sendRecorded(item: Item, user: User, message: RecordedMessage): Promise<void> {
    const occurrence = await this.occurrences.create(user.id, item.id, message.header);

    try {
      const messageId = await this.telegram.send(user.chatId, message.text, message.keyboard(occurrence.id));

      await this.occurrences.update(occurrence, {
        status: message.status,
        text: message.text,
        chatId: user.chatId,
        messageId,
        sentAt: new Date(),
        attempts: 1,
      });
    } catch (error) {
      await this.occurrences.update(occurrence, { status: 'missed', text: message.text, attempts: MAX_SEND_ATTEMPTS });
      await this.handleSendError(user, error);
    }
  }

  /** Appends a status line to a sent message and keeps only its link buttons. */
  async finalize(occurrence: Occurrence, item: Item, statusLine: string): Promise<void> {
    if (!occurrence.chatId || !occurrence.messageId) return;

    const text = `${occurrence.text}\n\n<i>${escapeHtml(statusLine)}</i>`;

    await this.telegram.edit(occurrence.chatId, occurrence.messageId, text, buildKeyboard(item.links));
  }

  private escalateAt(item: Item, user: User, sentAt: Date): Date | null {
    const allowed = item.escalate && !SERVICE_KINDS.has(item.kind);
    if (!allowed) return null;

    const candidate = nextMorning(sentAt, item.timezone, user.escalateHour, 0);
    const collidesWithNextRun = item.nextRunAt !== null && item.nextRunAt.getTime() <= candidate.getTime();

    return collidesWithNextRun ? null : candidate;
  }

  private async handleSendError(user: User, error: unknown): Promise<void> {
    if (error instanceof RecipientGoneError) {
      this.logger.warn(`user ${user.id} is unreachable: ${error.message}`);
      await this.users.markBlocked(user.id);
      return;
    }

    throw error;
  }
}
