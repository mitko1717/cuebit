import { Injectable, Logger } from '@nestjs/common';
import { UserError } from '../../common/user-error';
import { messages, type Messages } from '../../i18n/i18n';
import type { BotContext } from '../bot-context';

/** User mistakes become a short reply; unexpected errors are logged and answered generically. */
@Injectable()
export class ErrorBoundaryMiddleware {
  private readonly logger = new Logger(ErrorBoundaryMiddleware.name);

  async handle(ctx: BotContext, next: () => Promise<void>): Promise<void> {
    try {
      await next();
    } catch (error) {
      await this.respond(ctx, error as Error);
    }
  }

  private async respond(ctx: BotContext, error: Error): Promise<void> {
    const isUserError = error instanceof UserError;
    const isBadJson = error instanceof SyntaxError;
    if (!isUserError && !isBadJson) this.logger.error(`[user ${ctx.user?.id}] ${error.message}`, error.stack);

    const m = ctx.m ?? messages(null);
    const text = this.messageFor(error, m);

    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({ text: text.slice(0, 190), show_alert: true }).catch(() => undefined);
      return;
    }

    await ctx.reply(`⚠️ ${text}`).catch(() => undefined);
  }

  private messageFor(error: Error, m: Messages): string {
    if (error instanceof UserError) return error.render(m);
    if (error instanceof SyntaxError) return m.errors.badJson(error.message);

    return m.errors.generic;
  }
}
