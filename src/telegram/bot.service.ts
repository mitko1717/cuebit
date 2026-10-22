import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Bot } from 'grammy';
import { UserError } from '../common/user-error';
import { appConfig } from '../config/app.config';
import { ItemsService } from '../items/items.service';
import { UsersService } from '../users/users.service';
import { replyHtml, type BotContext, type BotHandler } from './bot-context';
import { ActionsHandler } from './handlers/actions.handler';
import { GeneralHandler } from './handlers/general.handler';
import { ItemsHandler } from './handlers/items.handler';
import { OverviewHandler } from './handlers/overview.handler';
import { ProjectsHandler } from './handlers/projects.handler';
import { TransferHandler } from './handlers/transfer.handler';
import { BOT } from './telegram.constants';
import { BOT_COMMANDS, BOT_DESCRIPTION, BOT_SHORT_DESCRIPTION, WELCOME } from './texts';

/** Wires middleware and handlers into the bot and runs long polling. */
@Injectable()
export class BotService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(BotService.name);
  private readonly handlers: BotHandler[];
  private isSetUp = false;

  constructor(
    @Inject(BOT) private readonly bot: Bot<BotContext>,
    @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
    private readonly users: UsersService,
    private readonly items: ItemsService,
    general: GeneralHandler,
    overview: OverviewHandler,
    itemsHandler: ItemsHandler,
    projects: ProjectsHandler,
    transfer: TransferHandler,
    actions: ActionsHandler,
  ) {
    // Order matters: specific commands first, catch-all text (actions) last.
    this.handlers = [general, overview, itemsHandler, projects, transfer, actions];
  }

  async onApplicationBootstrap(): Promise<void> {
    this.setup();

    if (!this.config.pollingEnabled) {
      this.logger.log('polling disabled (BOT_POLLING=false)');

      return;
    }

    // Never block app startup on Telegram: profile and polling run in the background.
    void this.publishProfile();
    void this.bot
      .start({
        allowed_updates: ['message', 'callback_query'],
        onStart: (info) => this.logger.log(`polling as @${info.username}`),
      })
      .catch((error: Error) => this.logger.error(`polling stopped: ${error.message}`));
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.bot.isRunning()) {
      await this.bot.stop();
    }
  }

  /** Exposed for tests: handle a raw update without polling. */
  setup(): void {
    if (this.isSetUp) {
      return;
    }

    this.isSetUp = true;
    this.bot.use((ctx, next) => this.authenticate(ctx, next));
    this.bot.use((ctx, next) => this.errorBoundary(ctx, next));
    this.registerAdmin();

    for (const handler of this.handlers) {
      handler.register(this.bot);
    }

    this.bot.catch((error) => this.logger.error(`[bot] ${(error.error as Error).message}`));
  }

  /** Private chats only; resolves (or registers) the user and runs onboarding for newcomers. */
  private async authenticate(ctx: BotContext, next: () => Promise<void>): Promise<void> {
    const isPrivate = ctx.chat?.type === 'private';

    if (!ctx.from || !isPrivate || ctx.from.is_bot) {
      return;
    }

    const resolved = await this.users.resolve(ctx.from, ctx.chat!.id);

    if (!resolved) {
      await ctx.reply('Реєстрація зараз закрита.');

      return;
    }

    ctx.user = resolved.user;

    if (resolved.created) {
      await this.items.createDefaults(resolved.user);
      await replyHtml(ctx, WELCOME);
      this.logger.log(`new user ${resolved.user.id}`);

      const isStart = ctx.message?.text?.startsWith('/start');

      if (isStart) {
        return;
      }
    }

    await next();
  }

  private async errorBoundary(ctx: BotContext, next: () => Promise<void>): Promise<void> {
    try {
      await next();
    } catch (error) {
      const isUserError = error instanceof UserError;
      const isBadJson = error instanceof SyntaxError;

      if (!isUserError && !isBadJson) {
        this.logger.error(`[user ${ctx.user?.id}] ${(error as Error).message}`, (error as Error).stack);
      }

      const text = isUserError
        ? (error as Error).message
        : isBadJson
          ? `Файл не є валідним JSON: ${(error as Error).message}`
          : 'Щось пішло не так. Спробуй ще раз або /help';

      if (ctx.callbackQuery) {
        await ctx.answerCallbackQuery({ text: text.slice(0, 190), show_alert: true }).catch(() => undefined);

        return;
      }

      await ctx.reply(`⚠️ ${text}`).catch(() => undefined);
    }
  }

  private registerAdmin(): void {
    this.bot.command('stats', async (ctx, next) => {
      if (ctx.user.role !== 'admin') {
        await next();

        return;
      }

      const stats = await this.users.stats();

      await replyHtml(ctx, `👥 Користувачів: ${stats.total} (активних ${stats.active}, заблокували бота ${stats.blocked})`);
    });
  }

  private async publishProfile(): Promise<void> {
    try {
      await this.bot.api.setMyCommands(BOT_COMMANDS);
      await this.bot.api.setMyDescription(BOT_DESCRIPTION);
      await this.bot.api.setMyShortDescription(BOT_SHORT_DESCRIPTION);
    } catch (error) {
      this.logger.warn(`profile update failed: ${(error as Error).message}`);
    }
  }
}
