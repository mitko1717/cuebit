import { Injectable } from '@nestjs/common';
import type { CheckResult } from '../checks/check-handlers';
import { ChecksService, type CheckAlert } from '../checks/checks.service';
import { buildKeyboard, buildText, itemHeader } from '../common/render';
import type { Item } from '../entities/item.entity';
import type { User } from '../entities/user.entity';
import { messages } from '../i18n/i18n';
import { DeliveryService } from './delivery.service';

/** Runs an automated check and delivers the alerts it decided on (unless muted). */
@Injectable()
export class CheckAlertsService {
  constructor(
    private readonly checks: ChecksService,
    private readonly delivery: DeliveryService,
  ) {}

  async run(item: Item, user: User, now = new Date()): Promise<CheckResult> {
    const outcome = await this.checks.evaluate(item, user, now);
    if (outcome.muted) return outcome.result;

    for (const alert of outcome.alerts) {
      await this.send(item, user, alert);
    }

    return outcome.result;
  }

  private async send(item: Item, user: User, alert: CheckAlert): Promise<void> {
    const header = itemHeader(item);
    const text = buildText({ header, body: alert.text, prefix: alert.prefix });
    const keyboard = (occurrenceId: number) => {
      const m = messages(user.language);
      const action = alert.needsAction ? { item, occurrenceId, m } : undefined;

      return buildKeyboard(item.links, action);
    };

    await this.delivery.sendRecorded(item, user, {
      header,
      text,
      status: alert.needsAction ? 'sent' : 'info',
      keyboard,
    });
  }
}
