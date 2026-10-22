import { Injectable, Logger } from '@nestjs/common';
import { langFromTelegram, messages } from '../../i18n/i18n';
import { ItemsService } from '../../items/items.service';
import { UsersService } from '../../users/users.service';
import { replyHtml, type BotContext } from '../bot-context';

/** Private chats only; resolves (or registers) the user and onboards newcomers. */
@Injectable()
export class AuthMiddleware {
  private readonly logger = new Logger(AuthMiddleware.name);

  constructor(
    private readonly users: UsersService,
    private readonly items: ItemsService,
  ) {}

  async handle(ctx: BotContext, next: () => Promise<void>): Promise<void> {
    const isPrivate = ctx.chat?.type === 'private';
    if (!ctx.from || !isPrivate || ctx.from.is_bot) return;

    const resolved = await this.users.resolve(ctx.from, ctx.chat!.id);

    if (!resolved) {
      await ctx.reply(messages(langFromTelegram(ctx.from.language_code)).users.registrationClosed);
      return;
    }

    ctx.user = resolved.user;
    ctx.m = messages(resolved.user.language);

    if (resolved.created) {
      await this.onboard(ctx);

      const isStart = ctx.message?.text?.startsWith('/start');
      if (isStart) return;
    }

    await next();
  }

  private async onboard(ctx: BotContext): Promise<void> {
    await this.items.createDefaults(ctx.user);
    await replyHtml(ctx, ctx.m.bot.welcome);
    this.logger.log(`new user ${ctx.user.id}`);
  }
}
