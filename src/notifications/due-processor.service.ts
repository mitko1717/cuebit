import { Injectable, Logger } from '@nestjs/common';
import { formatLocal } from '../common/schedule';
import type { Item } from '../entities/item.entity';
import type { Occurrence } from '../entities/occurrence.entity';
import type { User } from '../entities/user.entity';
import { messages } from '../i18n/i18n';
import { ItemsService } from '../items/items.service';
import { CheckAlertsService } from './check-alerts.service';
import { DeliveryService } from './delivery.service';
import { DigestService } from './digest.service';
import { MAX_SEND_ATTEMPTS, SERVICE_KINDS } from './notification.constants';
import { OccurrencesService } from './occurrences.service';

/** What the scheduler tick does: due items, snoozed and escalated re-sends, failed-send retries. */
@Injectable()
export class DueProcessor {
  private readonly logger = new Logger(DueProcessor.name);

  constructor(
    private readonly items: ItemsService,
    private readonly occurrences: OccurrencesService,
    private readonly delivery: DeliveryService,
    private readonly checkAlerts: CheckAlertsService,
    private readonly digest: DigestService,
  ) {}

  async processDue(now: Date): Promise<number> {
    const items = await this.items.claimDue(now);

    for (const item of items) {
      await this.safely(`item ${item.id}`, () => this.runItem(item, item.user!, now));
    }

    return items.length;
  }

  /** Runs one item now — by the scheduler or by /run. */
  async runItem(item: Item, user: User, now = new Date()): Promise<void> {
    if (item.kind === 'check') {
      await this.checkAlerts.run(item, user, now);
      return;
    }

    if (item.kind === 'digest') {
      await this.digest.send(item, user, now);
      return;
    }

    await this.delivery.fire(item, user);
  }

  async processSnoozed(now: Date): Promise<void> {
    for (const occurrence of await this.occurrences.dueSnoozed(now)) {
      const prefix = (item: Item) => messages(item.user!.language).delivery.snoozedPrefix;

      await this.safely(`snooze ${occurrence.id}`, () => this.resend(occurrence, prefix, { snoozeUntil: null }));
    }
  }

  async processEscalations(now: Date): Promise<void> {
    for (const occurrence of await this.occurrences.dueEscalations(now)) {
      const sentAt = occurrence.sentAt ?? occurrence.createdAt;
      const prefix = (item: Item) => {
        const m = messages(item.user!.language);

        return m.delivery.escalatedPrefix(formatLocal(sentAt, item.timezone, undefined, m.locale));
      };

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

        await this.delivery.deliver(occurrence, item, item.user!);
      });
    }
  }

  private async resend(occurrence: Occurrence, prefix: (item: Item) => string, patch: Partial<Occurrence>): Promise<void> {
    const item = await this.items.findWithRelations(occurrence.itemId);
    if (!item || item.user!.blockedAt) return;

    await this.delivery.resend(occurrence, item, item.user!, prefix(item), patch);
  }

  private async safely(label: string, action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.logger.error(`[${label}] ${(error as Error).message}`, (error as Error).stack);
    }
  }
}
