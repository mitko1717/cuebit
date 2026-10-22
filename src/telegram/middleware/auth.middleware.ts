import { Injectable, Logger } from '@nestjs/common';
import { ItemsService } from '../../items/items.service';
import { UsersService } from '../../users/users.service';
import { replyHtml, type BotContext } from '../bot-context';
import { WELCOME } from '../texts';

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
      await ctx.reply('Реєстрація зараз закрита.');
      return;
    }

    ctx.user = resolved.user;

    if (resolved.created) {
      await this.onboard(ctx);

      const isStart = ctx.message?.text?.startsWith('/start');
      if (isStart) return;
    }

    await next();
  }

  private async onboard(ctx: BotContext): Promise<void> {
    await this.items.createDefaults(ctx.user);
    await replyHtml(ctx, WELCOME);
    this.logger.log(`new user ${ctx.user.id}`);
  }
}
