import { Injectable } from '@nestjs/common';
import { InlineKeyboard, type Bot } from 'grammy';
import { UserError } from '../../common/user-error';
import { UsersService } from '../../users/users.service';
import { argsOf, replyHtml, type BotContext, type BotHandler } from '../bot-context';
import { GUIDE, HELP, WELCOME } from '../texts';

/** /start, /help, /guide, settings and account removal. */
@Injectable()
export class GeneralHandler implements BotHandler {
  constructor(private readonly users: UsersService) {}

  register(bot: Bot<BotContext>): void {
    bot.command('start', (ctx) => replyHtml(ctx, WELCOME));
    bot.command('help', (ctx) => replyHtml(ctx, HELP));
    bot.command('guide', (ctx) => replyHtml(ctx, GUIDE));

    bot.command('settings', async (ctx) => {
      const { user } = ctx;
      const lines = [
        '<b>⚙️ Налаштування</b>',
        `Часова зона: <code>${user.timezone}</code> — /tz Europe/Kyiv`,
        `Повтор незробленого: о ${user.escalateHour}:00 наступного ранку — /hours ескалація 9`,
        `Типова година («завтра», дати без часу): ${user.defaultHour}:00 — /hours типова 10`,
        `Час плану дня: /edit id коли щодня 08:00 (id — у /list, тип «дайджест»)`,
        `Куди надсилати: ${user.chatId === user.telegramId ? 'особисті повідомлення' : user.chatId} — /chat id каналу (бот має бути адміном) або /chat me`,
      ];

      await replyHtml(ctx, lines.join('\n'));
    });

    bot.command('tz', async (ctx) => {
      const timezone = argsOf(ctx);

      if (!timezone) {
        throw new UserError('Формат: /tz Europe/Kyiv');
      }

      await this.users.setTimezone(ctx.user, timezone);
      await replyHtml(ctx, `Часова зона: <code>${timezone}</code>. Нові й відредаговані записи рахуються в ній.`);
    });

    bot.command('hours', async (ctx) => {
      const [name, rawHour] = argsOf(ctx).split(/\s+/);
      const hour = Number(rawHour);
      const field = { ескалація: 'escalateHour', типова: 'defaultHour' }[name ?? ''] as 'escalateHour' | 'defaultHour' | undefined;

      if (!field) {
        throw new UserError('Формат: /hours ескалація 9 або /hours типова 10');
      }

      await this.users.setHours(ctx.user, { [field]: hour });
      await replyHtml(ctx, `Збережено: ${name} — ${hour}:00`);
    });

    bot.command('chat', async (ctx) => {
      const arg = argsOf(ctx);
      const chatId = arg === 'me' || !arg ? ctx.user.telegramId : Number(arg);

      if (!Number.isFinite(chatId)) {
        throw new UserError('Формат: /chat -100… (id каналу, де бот — адмін) або /chat me');
      }

      // Probe first so a typo doesn't silently swallow every notification.
      await ctx.api.sendMessage(chatId, '✅ Нагадування надходитимуть сюди');
      await this.users.setChat(ctx.user, chatId);
      await replyHtml(ctx, 'Збережено.');
    });

    bot.command('deleteme', async (ctx) => {
      const keyboard = new InlineKeyboard().text('🗑 Так, видалити все', 'me:delete').text('Скасувати', 'me:cancel');

      await ctx.reply('Видалити всі твої проєкти, нагадування й історію? Це незворотно. Порада: спершу /export.', {
        reply_markup: keyboard,
      });
    });

    bot.callbackQuery('me:delete', async (ctx) => {
      await this.users.remove(ctx.user);
      await ctx.editMessageText('Усі дані видалено. /start — почати заново.');
      await ctx.answerCallbackQuery();
    });

    bot.callbackQuery('me:cancel', async (ctx) => {
      await ctx.editMessageText('Скасовано.');
      await ctx.answerCallbackQuery();
    });
  }
}
