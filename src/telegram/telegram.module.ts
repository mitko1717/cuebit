import { autoRetry } from '@grammyjs/auto-retry';
import { Global, Module } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { Bot } from 'grammy';
import { appConfig } from '../config/app.config';
import { BOT } from './telegram.constants';
import { TelegramService } from './telegram.service';

/** Outbound Telegram access (the Bot instance + TelegramService). Handlers live in BotModule. */
@Global()
@Module({
  providers: [
    {
      provide: BOT,
      inject: [appConfig.KEY],
      useFactory: (config: ConfigType<typeof appConfig>) => {
        const bot = new Bot(config.botToken);

        // Waits and retries on 429 / 5xx — keeps us inside Telegram rate limits as users grow.
        bot.api.config.use(autoRetry({ maxRetryAttempts: 3, maxDelaySeconds: 60 }));

        return bot;
      },
    },
    TelegramService,
  ],
  exports: [BOT, TelegramService],
})
export class TelegramModule {}
