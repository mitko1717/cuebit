import { Injectable } from '@nestjs/common';
import type { Bot } from 'grammy';
import { escapeHtml } from '../../common/render';
import { formatLocal } from '../../common/schedule';
import { UserError } from '../../common/user-error';
import { parseLink } from '../../items/item-form';
import { ProjectsService } from '../../projects/projects.service';
import { PromptsService } from '../../prompts/prompts.service';
import { TelegramService } from '../telegram.service';
import { argsOf, replyHtml, type BotContext, type BotHandler } from '../bot-context';

const INLINE_CONTEXT_LIMIT = 3500;

/** Projects, their context and the agent prompt. */
@Injectable()
export class ProjectsHandler implements BotHandler {
  constructor(
    private readonly projects: ProjectsService,
    private readonly prompts: PromptsService,
    private readonly telegram: TelegramService,
  ) {}

  register(bot: Bot<BotContext>): void {
    bot.command('projects', async (ctx) => {
      const projects = await this.projects.list(ctx.user.id);

      if (projects.length === 0) {
        await replyHtml(ctx, 'Проєктів немає. Створи: <code>/project myapp 🚀 Мій застосунок</code>, далі /prompt myapp');

        return;
      }

      const lines = projects.map((project) => {
        const context = project.contextUpdatedAt
          ? `контекст ${project.context.length} симв., ${formatLocal(project.contextUpdatedAt, ctx.user.timezone, 'dd.MM.yyyy')}`
          : '⚠️ без контексту';

        return `${project.emoji} <code>${project.slug}</code> ${escapeHtml(project.name)} · 🔗 ${project.links.length} · ${context}`;
      });

      await replyHtml(ctx, lines.join('\n'));
    });

    bot.command('project', async (ctx) => {
      const match = /^(\S+)\s+(\S+)\s+(.+)$/.exec(argsOf(ctx));

      if (!match) {
        throw new UserError('Формат: /project slug емодзі Назва. Напр.: /project quiz 🧠 Quiz Network');
      }

      const project = await this.projects.upsert(ctx.user.id, { slug: match[1], emoji: match[2], name: match[3].trim() });
      const next = project.context ? '' : `\nДалі — контекст: /prompt ${project.slug} (через AI-агента) або /context ${project.slug} текст`;

      await replyHtml(ctx, `${project.emoji} ${escapeHtml(project.name)} (<code>${project.slug}</code>) збережено${next}`);
    });

    bot.command('delproject', async (ctx) => {
      const project = await this.projects.get(ctx.user.id, argsOf(ctx));

      await this.projects.remove(project);
      await replyHtml(ctx, `🗑 Проєкт ${escapeHtml(project.name)} видалено. Його записи лишились без проєкту (/list).`);
    });

    bot.command('plink', async (ctx) => {
      const match = /^(\S+)\s+([\s\S]+)$/.exec(argsOf(ctx));

      if (!match) {
        throw new UserError('Формат: /plink slug Назва | https://...');
      }

      const project = await this.projects.get(ctx.user.id, match[1]);

      await this.projects.addLink(project, parseLink(match[2]));
      await replyHtml(ctx, `🔗 Додав до ${escapeHtml(project.name)}`);
    });

    bot.command('context', async (ctx) => {
      const match = /^(\S+)\s*([\s\S]*)$/.exec(argsOf(ctx));

      if (!match) {
        throw new UserError('Формат: /context slug — показати; /context slug текст — замінити; або .md-файл з підписом /context slug');
      }

      const project = await this.projects.get(ctx.user.id, match[1]);
      const newContext = match[2].trim();

      if (newContext) {
        await this.projects.setContext(project, newContext);
        await replyHtml(ctx, `📚 Контекст ${escapeHtml(project.name)} оновлено (${newContext.length} симв.). Онови нагадування: /prompt ${project.slug}`);

        return;
      }

      if (!project.context) {
        await replyHtml(ctx, `Контексту ще немає. /prompt ${project.slug} — згенерувати через агента, або /context ${project.slug} текст`);

        return;
      }

      if (project.context.length > INLINE_CONTEXT_LIMIT) {
        await this.telegram.sendDocument(ctx.chat!.id, project.context, `context-${project.slug}.md`, `📚 ${project.name}`);

        return;
      }

      await replyHtml(ctx, `<b>📚 ${escapeHtml(project.name)}</b>\n\n${escapeHtml(project.context)}`);
    });

    bot.command('prompt', async (ctx) => {
      const slug = argsOf(ctx);
      const project = slug ? await this.projects.get(ctx.user.id, slug) : null;
      const prompt = await this.prompts.agentPrompt(ctx.user, project);
      const filename = `prompt-${project?.slug ?? 'new-project'}.md`;
      const steps = [
        '🤖 <b>Промпт для AI-агента</b>',
        '1. Відкрий агента, який знає проєкт (де ти його розробляв) — у ньому вже є код і контекст.',
        '2. Віддай йому цей файл (або вміст) як завдання.',
        '3. Агент поверне JSON — надішли файл сюди з підписом <code>/import</code>.',
        project ? 'У промпті вже є поточний контекст і записи — агент оновить їх, не дублюючи.' : 'Порада: спершу створи проєкт (/project), тоді /prompt slug додасть його поточний стан.',
      ];

      await this.telegram.sendDocument(ctx.chat!.id, prompt, filename);
      await replyHtml(ctx, steps.join('\n'));
    });
  }
}
