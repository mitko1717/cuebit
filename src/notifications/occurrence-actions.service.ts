import { Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import { formatLocal } from '../common/schedule';
import { UserError } from '../common/user-error';
import type { Item } from '../entities/item.entity';
import type { Occurrence } from '../entities/occurrence.entity';
import type { User } from '../entities/user.entity';
import { ItemsService } from '../items/items.service';
import { DeliveryService } from './delivery.service';
import { OccurrencesService } from './occurrences.service';

interface ActionContext {
  user: User;
  occurrence: Occurrence;
  item: Item;
  now: Date;
  time: string;
  arg?: string;
}

type ActionHandler = (context: ActionContext) => Promise<string>;

/** Reactions to the buttons under a notification: done, snooze, problem, ack, mute. */
@Injectable()
export class OccurrenceActionsService {
  private readonly handlers: Record<string, ActionHandler> = {
    done: (context) => this.done(context),
    snz: (context) => this.snooze(context),
    prob: (context) => this.problem(context),
    ack: (context) => this.ack(context),
    mute: (context) => this.mute(context),
  };

  constructor(
    private readonly items: ItemsService,
    private readonly occurrences: OccurrencesService,
    private readonly delivery: DeliveryService,
  ) {}

  async act(user: User, occurrenceId: number, action: string, arg?: string): Promise<string> {
    const handler = this.handlers[action];
    if (!handler) throw new UserError('Невідома дія');

    const occurrence = await this.occurrences.find(user.id, occurrenceId);
    const item = occurrence ? await this.items.findWithRelations(occurrence.itemId) : null;
    if (!occurrence || !item) return 'Не знайдено (видалено?)';

    const now = new Date();
    const time = formatLocal(now, user.timezone, 'HH:mm');

    return handler({ user, occurrence, item, now, time, arg });
  }

  /** Closes all open occurrences of an item and the item itself if it is a one-off. */
  async complete(user: User, item: Item): Promise<void> {
    for (const occurrence of await this.occurrences.open(item.id)) {
      await this.act(user, occurrence.id, 'done');
    }

    await this.items.markOneOffDone(item, new Date());
  }

  private async done({ occurrence, item, now, time }: ActionContext): Promise<string> {
    await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
    await this.items.markOneOffDone(item, now);
    await this.delivery.finalize(occurrence, item, `✅ Зроблено · ${time}`);

    return 'Зроблено ✅';
  }

  private async snooze({ user, occurrence, item, now, arg }: ActionContext): Promise<string> {
    const until = this.snoozeUntil(arg, now, user);
    const label = formatLocal(until, user.timezone);

    await this.occurrences.update(occurrence, { status: 'snoozed', snoozeUntil: until, actedAt: now });
    await this.delivery.finalize(occurrence, item, `⏰ Відкладено до ${label}`);

    return `Нагадаю ${label}`;
  }

  private async problem({ occurrence, item, now, time }: ActionContext): Promise<string> {
    const statusLine = `⚠️ Є проблема · ${time} — відповідай на це повідомлення, щоб записати деталі`;

    await this.occurrences.update(occurrence, { status: 'problem', actedAt: now });
    await this.delivery.finalize(occurrence, item, statusLine);

    return 'Записав як проблему';
  }

  private async ack({ occurrence, item, now, time }: ActionContext): Promise<string> {
    await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
    await this.delivery.finalize(occurrence, item, `👀 Взяв у роботу · ${time}`);

    return 'Ок';
  }

  private async mute({ user, occurrence, item, now, arg }: ActionContext): Promise<string> {
    const hours = Number(arg) || 3;
    const until = DateTime.fromJSDate(now).plus({ hours }).toJSDate();
    const label = formatLocal(until, user.timezone);

    await this.items.setMute(item, until);
    await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
    await this.delivery.finalize(occurrence, item, `🔕 Тиша до ${label}`);

    return `Тиша до ${label}`;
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
}
