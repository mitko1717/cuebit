import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { Bot } from 'grammy';
import { escapeHtml } from '../../common/render';
import { UserError } from '../../common/user-error';
import { appConfig } from '../../config/app.config';
import { TransferService, type ExportData } from '../../items/transfer.service';
import { ProjectsService } from '../../projects/projects.service';
import { TelegramService } from '../telegram.service';
import { argsOf, replyHtml, type BotContext, type BotHandler } from '../bot-context';

const MAX_FILE_BYTES = 1_000_000;

/** /export and incoming files: JSON with /import, markdown with /context slug. */
@Injectable()
export class TransferHandler implements BotHandler {
  constructor(
    private readonly transfer: TransferService,
    private readonly projects: ProjectsService,
    private readonly telegram: TelegramService,
    @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
  ) {}

  register(bot: Bot<BotContext>): void {
    bot.command('export', async (ctx) => {
      const slug = argsOf(ctx) || undefined;
      const data = await this.transfer.export(ctx.user, slug);
      const date = new Date().toISOString().slice(0, 10);
      const caption = `Проєктів: ${data.projects.length}, записів: ${data.items.length}`;

      await this.telegram.sendDocument(ctx.chat!.id, JSON.stringify(data, null, 2), `cuebit-${slug ?? 'all'}-${date}.json`, caption);
    });

    bot.command('import', (ctx) => replyHtml(ctx, 'Надішли JSON-файл з підписом <code>/import</code> — шаблон дає /prompt'));

    bot.on('message:document', async (ctx) => {
      const caption = ctx.message.caption ?? '';

      if (caption.startsWith('/import')) {
        const data = JSON.parse(await this.download(ctx)) as ExportData;
        const result = await this.transfer.import(ctx.user, data);

        await replyHtml(ctx, `📥 Імпорт: проєктів ${result.projects}, нових записів ${result.created}, оновлено ${result.updated}.\nПеревір: /list · /plan`);

        return;
      }

      if (caption.startsWith('/context')) {
        const slug = caption.replace(/^\/context\s*/, '').trim();
        const project = await this.projects.get(ctx.user.id, slug);
        const content = await this.download(ctx);

        await this.projects.setContext(project, content);
        await replyHtml(ctx, `📚 Контекст ${escapeHtml(project.name)} оновлено (${content.length} симв.)`);

        return;
      }

      await replyHtml(ctx, 'Що з цим файлом? Підпис <code>/import</code> — для JSON, <code>/context slug</code> — для контексту.');
    });
  }

  private async download(ctx: BotContext): Promise<string> {
    const document = ctx.message?.document;

    if (!document || (document.file_size ?? 0) > MAX_FILE_BYTES) {
      throw new UserError('Файл завеликий (максимум 1 МБ)');
    }

    const file = await ctx.getFile();
    const url = `https://api.telegram.org/file/bot${this.config.botToken}/${file.file_path}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`download failed: ${response.status}`);
    }

    return response.text();
  }
}
