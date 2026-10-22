import { Inject, Injectable, Logger } from '@nestjs/common';
import { GrammyError, InputFile, type Bot, type InlineKeyboard } from 'grammy';
import { escapeHtml } from '../common/render';
import { BOT } from './telegram.constants';

/** The recipient blocked the bot or deleted the chat — stop sending until they return. */
export class RecipientGoneError extends Error {}

const BASE_OPTIONS = {
  parse_mode: 'HTML' as const,
  link_preview_options: { is_disabled: true },
};

/** Thin outbound layer over the Bot API: sending, editing, documents, error mapping. */
@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  constructor(@Inject(BOT) private readonly bot: Bot) {}

  get api() {
    return this.bot.api;
  }

  /** Sends HTML; if Telegram rejects a link button, re-sends without the keyboard. */
  async send(chatId: number, text: string, keyboard?: InlineKeyboard): Promise<number> {
    try {
      const message = await this.bot.api.sendMessage(chatId, text, { ...BASE_OPTIONS, reply_markup: keyboard });

      return message.message_id;
    } catch (error) {
      this.rethrowIfGone(error);

      const isButtonError = error instanceof GrammyError && /BUTTON|URL/i.test(error.description);

      if (!isButtonError || !keyboard) {
        throw error;
      }

      const fallback = `${text}\n\n⚠️ ${escapeHtml((error as GrammyError).description)}`;
      const message = await this.bot.api.sendMessage(chatId, fallback, BASE_OPTIONS);

      return message.message_id;
    }
  }

  /** Edits a sent message. Old or unchanged messages can't be edited — that's not critical. */
  async edit(chatId: number, messageId: number, text: string, keyboard?: InlineKeyboard): Promise<void> {
    try {
      await this.bot.api.editMessageText(chatId, messageId, text, { ...BASE_OPTIONS, reply_markup: keyboard });
    } catch (error) {
      this.logger.warn(`edit ${chatId}/${messageId}: ${(error as Error).message}`);
    }
  }

  async sendDocument(chatId: number, content: string, filename: string, caption?: string): Promise<void> {
    const file = new InputFile(Buffer.from(content, 'utf8'), filename);

    await this.bot.api.sendDocument(chatId, file, { caption });
  }

  private rethrowIfGone(error: unknown): void {
    const isGone = error instanceof GrammyError
      && (error.error_code === 403 || /chat not found/i.test(error.description));

    if (isGone) {
      throw new RecipientGoneError(error.description);
    }
  }
}
