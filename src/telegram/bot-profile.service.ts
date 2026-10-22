import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Bot } from 'grammy';
import { BOT } from './telegram.constants';
import { BOT_COMMANDS, BOT_DESCRIPTION, BOT_SHORT_DESCRIPTION } from './texts';

/** Publishes the command menu and profile descriptions to Telegram. */
@Injectable()
export class BotProfileService {
  private readonly logger = new Logger(BotProfileService.name);

  constructor(@Inject(BOT) private readonly bot: Bot) {}

  async publish(): Promise<void> {
    try {
      await this.bot.api.setMyCommands(BOT_COMMANDS);
      await this.bot.api.setMyDescription(BOT_DESCRIPTION);
      await this.bot.api.setMyShortDescription(BOT_SHORT_DESCRIPTION);
    } catch (error) {
      this.logger.warn(`profile update failed: ${(error as Error).message}`);
    }
  }
}
