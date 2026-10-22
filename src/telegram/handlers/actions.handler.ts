import { Injectable } from '@nestjs/common';
import type { Bot } from 'grammy';
import { NotificationsService } from '../../notifications/notifications.service';
import { OccurrencesService } from '../../notifications/occurrences.service';
import { replyHtml, type BotContext, type BotHandler } from '../bot-context';

/** Buttons under notifications and replies-as-notes. Registered last: catches remaining text. */
@Injectable()
export class ActionsHandler implements BotHandler {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly occurrences: OccurrencesService,
  ) {}

  register(bot: Bot<BotContext>): void {
    bot.callbackQuery(/^a:(\w+):(\d+)(?::(\w+))?$/, async (ctx) => {
      const [, action, rawId, arg] = ctx.match;
      const toast = await this.notifications.act(ctx.user, Number(rawId), action, arg);

      await ctx.answerCallbackQuery({ text: toast });
    });

    bot.on('message:text', async (ctx) => {
      const target = ctx.message.reply_to_message;

      if (!target) {
        await replyHtml(ctx, 'Не зрозумів. /help — команди, /guide — як усе працює');

        return;
      }

      const occurrence = await this.occurrences.findByMessage(ctx.user.id, ctx.chat.id, target.message_id);

      if (!occurrence) {
        await replyHtml(ctx, 'Це не нагадування — нотатку нікуди записати');

        return;
      }

      await this.occurrences.addNote(occurrence, ctx.message.text);
      await ctx.react('✍');
    });
  }
}
