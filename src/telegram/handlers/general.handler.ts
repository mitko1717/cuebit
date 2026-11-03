import { Injectable } from '@nestjs/common';
import { InlineKeyboard, type Bot } from 'grammy';
import { UserError } from '../../common/user-error';
import { isLang, LANGS, messages, type Lang } from '../../i18n/i18n';
import { UsersService } from '../../users/users.service';
import { BotProfileService } from '../bot-profile.service';
import { buildMainKeyboard } from '../main-keyboard';
import { argsOf, replyHtml, type BotContext, type BotHandler } from '../bot-context';

/** /start, /help, /guide, settings, language and account removal. */
@Injectable()
export class GeneralHandler implements BotHandler {
  constructor(
    private readonly users: UsersService,
    private readonly profile: BotProfileService,
  ) {}

  register(bot: Bot<BotContext>): void {
    bot.command('start', async (ctx) => {
      const keyboard = buildMainKeyboard(ctx.user.language);

      await ctx.reply(ctx.m.bot.welcome, { parse_mode: 'HTML', reply_markup: keyboard });
    });
    bot.command('help', (ctx) => replyHtml(ctx, ctx.m.bot.help));
    bot.command('guide', (ctx) => replyHtml(ctx, ctx.m.bot.guide));

    bot.command('settings', async (ctx) => {
      const { user, m } = ctx;
      const target = user.chatId === user.telegramId ? m.replies.privateChat : String(user.chatId);
      const lines = [
        m.replies.settingsTitle,
        m.replies.settingsLanguage(m.languageName),
        m.replies.settingsTimezone(user.timezone),
        m.replies.settingsEscalation(user.escalateHour),
        m.replies.settingsDefaultHour(user.defaultHour),
        m.replies.settingsDigest,
        m.replies.settingsChat(target),
      ];

      await replyHtml(ctx, lines.join('\n'));
    });

    bot.command('lang', async (ctx) => {
      const arg = argsOf(ctx).toLowerCase();

      if (isLang(arg)) {
        await this.switchLanguage(ctx, arg);
        return;
      }

      const keyboard = new InlineKeyboard();

      for (const lang of LANGS) {
        keyboard.text(messages(lang).languageName, `lang:${lang}`);
      }

      await ctx.reply(ctx.m.replies.chooseLanguage, { reply_markup: keyboard });
    });

    bot.callbackQuery(/^lang:(\w+)$/, async (ctx) => {
      const lang = ctx.match[1];
      if (!isLang(lang)) return;

      await this.switchLanguage(ctx, lang);
      await ctx.answerCallbackQuery();
    });

    bot.command('tz', async (ctx) => {
      const timezone = argsOf(ctx);
      if (!timezone) throw new UserError((m) => m.replies.tzFormat);

      await this.users.setTimezone(ctx.user, timezone);
      await replyHtml(ctx, ctx.m.replies.tzSaved(timezone));
    });

    bot.command('hours', async (ctx) => {
      const [name, rawHour] = argsOf(ctx).split(/\s+/);
      const hour = Number(rawHour);
      const field = this.hourField(name ?? '');
      if (!field) throw new UserError((m) => m.replies.hoursFormat);

      await this.users.setHours(ctx.user, { [field]: hour });
      await replyHtml(ctx, ctx.m.replies.hoursSaved(name, hour));
    });

    bot.command('chat', async (ctx) => {
      const arg = argsOf(ctx);
      const chatId = arg === 'me' || !arg ? ctx.user.telegramId : Number(arg);
      if (!Number.isFinite(chatId)) throw new UserError((m) => m.replies.chatFormat);

      // Probe first so a typo doesn't silently swallow every notification.
      await ctx.api.sendMessage(chatId, ctx.m.replies.chatProbe);
      await this.users.setChat(ctx.user, chatId);
      await replyHtml(ctx, ctx.m.replies.saved);
    });

    bot.command('deleteme', async (ctx) => {
      const keyboard = new InlineKeyboard()
        .text(ctx.m.buttons.deleteAll, 'me:delete')
        .text(ctx.m.buttons.cancel, 'me:cancel');

      await ctx.reply(ctx.m.replies.deleteConfirm, { reply_markup: keyboard });
    });

    bot.callbackQuery('me:delete', async (ctx) => {
      await this.users.remove(ctx.user);
      await ctx.editMessageText(ctx.m.replies.deletedAll);
      await ctx.answerCallbackQuery();
    });

    bot.callbackQuery('me:cancel', async (ctx) => {
      await ctx.editMessageText(ctx.m.replies.cancelled);
      await ctx.answerCallbackQuery();
    });
  }

  private async switchLanguage(ctx: BotContext, lang: Lang): Promise<void> {
    ctx.user = await this.users.setLanguage(ctx.user, lang);
    ctx.m = messages(lang);

    await this.profile.publishForChat(ctx.chat!.id, lang);
    await replyHtml(ctx, ctx.m.replies.languageSet);
  }

  /** Accepts the field names of every language: /hours escalation 9, /hours ескалація 9. */
  private hourField(name: string): 'escalateHour' | 'defaultHour' | undefined {
    const key = name.toLowerCase();

    return LANGS.map((lang) => messages(lang).hourFields[key]).find(Boolean);
  }
}
