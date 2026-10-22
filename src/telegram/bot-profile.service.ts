import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Bot } from 'grammy';
import type { LanguageCode } from 'grammy/types';
import { messages, type Lang } from '../i18n/i18n';
import { BOT } from './telegram.constants';

/** Publishes the command menu and profile descriptions to Telegram, per language. */
@Injectable()
export class BotProfileService {
  private readonly logger = new Logger(BotProfileService.name);

  constructor(@Inject(BOT) private readonly bot: Bot) {}

  /** Default profile in English; Ukrainian for clients with language_code "uk" or "ru". */
  async publish(): Promise<void> {
    try {
      await this.publishFor(messages('en'));
      await this.publishFor(messages('uk'), 'uk');
      await this.publishFor(messages('uk'), 'ru');
    } catch (error) {
      this.logger.warn(`profile update failed: ${(error as Error).message}`);
    }
  }

  /** A user's chosen language may differ from their Telegram client — their menu follows the choice. */
  async publishForChat(chatId: number, lang: Lang): Promise<void> {
    const scope = { type: 'chat' as const, chat_id: chatId };

    await this.bot.api.setMyCommands(messages(lang).bot.commands, { scope }).catch((error: Error) => {
      this.logger.warn(`chat menu update failed: ${error.message}`);
    });
  }

  private async publishFor(m: ReturnType<typeof messages>, languageCode?: LanguageCode): Promise<void> {
    const options = languageCode ? { language_code: languageCode } : {};

    await this.bot.api.setMyCommands(m.bot.commands, options);
    await this.bot.api.setMyDescription(m.bot.description, options);
    await this.bot.api.setMyShortDescription(m.bot.shortDescription, options);
  }
}
