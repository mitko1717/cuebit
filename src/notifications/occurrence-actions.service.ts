import { Injectable } from '@nestjs/common';
import { DateTime } from 'luxon';
import { formatLocal } from '../common/schedule';
import { UserError } from '../common/user-error';
import type { Item } from '../entities/item.entity';
import type { Occurrence } from '../entities/occurrence.entity';
import type { User } from '../entities/user.entity';
import { messages, type Messages } from '../i18n/i18n';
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
  m: Messages;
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
    if (!handler) throw new UserError((m) => m.actions.unknown);

    const occurrence = await this.occurrences.find(user.id, occurrenceId);
    const item = occurrence ? await this.items.findWithRelations(occurrence.itemId) : null;
    const m = messages(user.language);
    if (!occurrence || !item) return m.actions.notFound;

    const now = new Date();
    const time = formatLocal(now, user.timezone, 'HH:mm');

    return handler({ user, occurrence, item, now, time, arg, m });
  }

  /** Closes all open occurrences of an item and the item itself if it is a one-off. */
  async complete(user: User, item: Item): Promise<void> {
    for (const occurrence of await this.occurrences.open(item.id)) {
      await this.act(user, occurrence.id, 'done');
    }

    await this.items.markOneOffDone(item, new Date());
  }

  private async done({ occurrence, item, now, time, m }: ActionContext): Promise<string> {
    await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
    await this.items.markOneOffDone(item, now);
    await this.delivery.finalize(occurrence, item, m.actions.doneStatus(time));

    return m.actions.doneToast;
  }

  private async snooze({ user, occurrence, item, now, arg, m }: ActionContext): Promise<string> {
    const until = this.snoozeUntil(arg, now, user);
    const label = formatLocal(until, user.timezone, undefined, m.locale);

    await this.occurrences.update(occurrence, { status: 'snoozed', snoozeUntil: until, actedAt: now });
    await this.delivery.finalize(occurrence, item, m.actions.snoozedStatus(label));

    return m.actions.snoozedToast(label);
  }

  private async problem({ occurrence, item, now, time, m }: ActionContext): Promise<string> {
    const statusLine = m.actions.problemStatus(time);

    await this.occurrences.update(occurrence, { status: 'problem', actedAt: now });
    await this.delivery.finalize(occurrence, item, statusLine);

    return m.actions.problemToast;
  }

  private async ack({ occurrence, item, now, time, m }: ActionContext): Promise<string> {
    await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
    await this.delivery.finalize(occurrence, item, m.actions.takenStatus(time));

    return m.actions.takenToast;
  }

  private async mute({ user, occurrence, item, now, arg, m }: ActionContext): Promise<string> {
    const hours = Number(arg) || 3;
    const until = DateTime.fromJSDate(now).plus({ hours }).toJSDate();
    const label = formatLocal(until, user.timezone);

    await this.items.setMute(item, until);
    await this.occurrences.update(occurrence, { status: 'done', actedAt: now });
    await this.delivery.finalize(occurrence, item, m.actions.mutedStatus(label));

    return m.actions.mutedToast(label);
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
