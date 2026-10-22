import { Injectable } from '@nestjs/common';
import { buildKeyboard, escapeHtml, KIND_EMOJI } from '../common/render';
import { formatLocal } from '../common/schedule';
import type { Item } from '../entities/item.entity';
import type { User } from '../entities/user.entity';
import { messages } from '../i18n/i18n';
import { DeliveryService } from './delivery.service';
import { PlanService } from './plan.service';

/** Morning plan: today's runs, unfinished items, undated todos, state of checks. */
@Injectable()
export class DigestService {
  constructor(
    private readonly plan: PlanService,
    private readonly delivery: DeliveryService,
  ) {}

  async send(item: Item, user: User, now = new Date()): Promise<void> {
    const m = messages(user.language);
    const date = formatLocal(now, user.timezone, 'cccc dd.MM', m.locale);
    const header = `${item.emoji || KIND_EMOJI.digest} ${item.title} · ${date}`;
    const sections = [
      `<b>${escapeHtml(header)}</b>`,
      await this.plan.plan(user, now, 1),
      await this.plan.openList(user),
      await this.plan.checksSummary(user),
      item.body ? escapeHtml(item.body) : '',
    ];
    const text = sections.filter(Boolean).join('\n\n');

    await this.delivery.sendRecorded(item, user, {
      header,
      text,
      status: 'info',
      keyboard: () => buildKeyboard(item.links),
    });
  }
}
