import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Bot } from 'grammy';
import type { Update } from 'grammy/types';
import { appConfig } from '../config/app.config';
import type { BotContext, BotHandler } from './bot-context';
import { BotProfileService } from './bot-profile.service';
import { ActionsHandler } from './handlers/actions.handler';
import { AdminHandler } from './handlers/admin.handler';
import { GeneralHandler } from './handlers/general.handler';
import { ItemsHandler } from './handlers/items.handler';
import { OverviewHandler } from './handlers/overview.handler';
import { ProjectsHandler } from './handlers/projects.handler';
import { TransferHandler } from './handlers/transfer.handler';
import { AuthMiddleware } from './middleware/auth.middleware';
import { commandFallback } from './middleware/command-fallback.middleware';
import { mainKeyboardButtons } from './main-keyboard';
import { ErrorBoundaryMiddleware } from './middleware/error-boundary.middleware';
import { BOT } from './telegram.constants';

/** Wires middleware and handlers into the bot and runs long polling. */
@Injectable()
export class BotService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(BotService.name);
  private readonly handlers: BotHandler[];
  private isSetUp = false;

  constructor(
    @Inject(BOT) private readonly bot: Bot<BotContext>,
    @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
    private readonly auth: AuthMiddleware,
    private readonly errorBoundary: ErrorBoundaryMiddleware,
    private readonly profile: BotProfileService,
    admin: AdminHandler,
    general: GeneralHandler,
    overview: OverviewHandler,
    items: ItemsHandler,
    projects: ProjectsHandler,
    transfer: TransferHandler,
    actions: ActionsHandler,
  ) {
    // Order matters: specific commands first, catch-all text (actions) last.
    this.handlers = [admin, general, overview, items, projects, transfer, actions];
  }

  async onApplicationBootstrap(): Promise<void> {
    this.setup();

    if (!this.config.pollingEnabled) {
      this.logger.log('polling disabled (BOT_POLLING=false)');
      return;
    }

    // Never block app startup on Telegram: profile and polling run in the background.
    void this.profile.publish();
    void this.bot
      .start({
        allowed_updates: ['message', 'callback_query'],
        onStart: (info) => this.logger.log(`polling as @${info.username}`),
      })
      .catch((error: Error) => this.logger.error(`polling stopped: ${error.message}`));
  }

  /** Run-once mode: handles every update queued since the last run; the final empty call confirms them. */
  async drainUpdates(): Promise<number> {
    this.setup();
    await this.bot.init();

    let offset = 0;
    let handled = 0;

    for (;;) {
      const updates = await this.bot.api.getUpdates({ offset, timeout: 0, allowed_updates: ['message', 'callback_query'] });
      if (updates.length === 0) break;

      for (const update of updates) {
        await this.handleSafely(update);
        offset = update.update_id + 1;
        handled += 1;
      }
    }

    return handled;
  }

  private async handleSafely(update: Update): Promise<void> {
    try {
      await this.bot.handleUpdate(update);
    } catch (error) {
      this.logger.error(`[bot] update ${update.update_id}: ${(error as Error).message}`);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.bot.isRunning()) await this.bot.stop();
  }

  /** Idempotent; exposed for tests that feed raw updates without polling. */
  setup(): void {
    if (this.isSetUp) return;

    this.isSetUp = true;
    this.bot.use((ctx, next) => this.auth.handle(ctx, next));
    this.bot.use((ctx, next) => this.errorBoundary.handle(ctx, next));
    this.bot.use(mainKeyboardButtons);
    this.bot.use(commandFallback);

    for (const handler of this.handlers) {
      handler.register(this.bot);
    }

    this.bot.catch((error) => this.logger.error(`[bot] ${(error.error as Error).message}`));
  }
}
