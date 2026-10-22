import { Injectable } from '@nestjs/common';
import type { Item } from '../entities/item.entity';
import type { CheckState } from '../entities/types';
import type { User } from '../entities/user.entity';
import { messages } from '../i18n/i18n';
import { ItemsService } from '../items/items.service';
import { runCheckHandler, type CheckResult } from './check-handlers';

export interface CheckAlert {
  prefix?: string;
  text: string;
  /** Problems get action buttons; recoveries are informational. */
  needsAction: boolean;
}

export interface CheckOutcome {
  result: CheckResult;
  alerts: CheckAlert[];
  muted: boolean;
}

/**
 * Runs an automated check and decides what is worth telling the user:
 * a failure only after N consecutive failures and only once, a recovery, or a change of the watched value.
 */
@Injectable()
export class ChecksService {
  constructor(private readonly items: ItemsService) {}

  async evaluate(item: Item, user: User, now = new Date()): Promise<CheckOutcome> {
    const state: CheckState = { ...item.state };
    const m = messages(user.language);
    const context = { trusted: user.role === 'admin', m };
    const result = await runCheckHandler(item.checkType ?? '', item.checkConfig, state as Record<string, unknown>, context);
    const threshold = Number(item.checkConfig.failuresBeforeAlert ?? 1);
    const muted = item.muteUntil !== null && item.muteUntil.getTime() > now.getTime();
    const alerts: CheckAlert[] = [];

    const fingerprintChanged = result.fingerprint !== undefined
      && state.fingerprint !== undefined
      && result.fingerprint !== state.fingerprint;

    if (result.fingerprint !== undefined) state.fingerprint = result.fingerprint;

    if (fingerprintChanged && result.ok) alerts.push({ prefix: m.checks.changed, text: result.text, needsAction: true });

    if (result.ok) {
      if (state.alerted) alerts.push({ prefix: m.checks.recovered, text: result.text, needsAction: false });

      state.fails = 0;
      state.alerted = false;
      state.lastOkAt = now.toISOString();
    } else {
      state.fails = (state.fails ?? 0) + 1;

      const shouldAlert = state.fails >= threshold && !state.alerted;

      if (shouldAlert) {
        const streak = threshold > 1 ? `\n${m.checks.streak(state.fails)}` : '';

        alerts.push({ text: `${result.text}${streak}`, needsAction: true });
        state.alerted = true;
      }
    }

    state.lastText = result.text;
    item.state = state;
    await this.items.saveState(item);

    return { result, alerts, muted };
  }
}
