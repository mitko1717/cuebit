import { Injectable } from '@nestjs/common';
import type { Bot } from 'grammy';
import { UsersService } from '../../users/users.service';
import { replyHtml, type BotContext, type BotHandler } from '../bot-context';

/** Admin-only commands; for everyone else they fall through as unknown. */
@Injectable()
export class AdminHandler implements BotHandler {
  constructor(private readonly users: UsersService) {}

  register(bot: Bot<BotContext>): void {
    bot.command('stats', async (ctx, next) => {
      if (ctx.user.role !== 'admin') {
        await next();
        return;
      }

      const stats = await this.users.stats();

      await replyHtml(ctx, `👥 Користувачів: ${stats.total} (активних ${stats.active}, заблокували бота ${stats.blocked})`);
    });
  }
}
