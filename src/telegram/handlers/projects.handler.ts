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
        await replyHtml(ctx, ctx.m.replies.noProjects);
        return;
      }

      const lines = projects.map((project) => {
        const context = project.contextUpdatedAt
          ? ctx.m.replies.contextInfo(project.context.length, formatLocal(project.contextUpdatedAt, ctx.user.timezone, 'dd.MM.yyyy'))
          : ctx.m.replies.noContextMark;

        return `${project.emoji} <code>${project.slug}</code> ${escapeHtml(project.name)} · 🔗 ${project.links.length} · ${context}`;
      });

      await replyHtml(ctx, lines.join('\n'));
    });

    bot.command('project', async (ctx) => {
      const match = /^(\S+)\s+(\S+)\s+(.+)$/.exec(argsOf(ctx));
      if (!match) throw new UserError((m) => m.replies.projectFormat);

      const project = await this.projects.upsert(ctx.user.id, { slug: match[1], emoji: match[2], name: match[3].trim() });
      const next = project.context ? '' : ctx.m.replies.projectNext(project.slug);

      await replyHtml(ctx, `${project.emoji} ${ctx.m.replies.projectSaved(escapeHtml(project.name), project.slug)}${next}`);
    });

    bot.command('delproject', async (ctx) => {
      const project = await this.projects.get(ctx.user.id, argsOf(ctx));

      await this.projects.remove(project);
      await replyHtml(ctx, ctx.m.replies.projectDeleted(escapeHtml(project.name)));
    });

    bot.command('plink', async (ctx) => {
      const match = /^(\S+)\s+([\s\S]+)$/.exec(argsOf(ctx));
      if (!match) throw new UserError((m) => m.replies.plinkFormat);

      const project = await this.projects.get(ctx.user.id, match[1]);

      await this.projects.addLink(project, parseLink(match[2]));
      await replyHtml(ctx, ctx.m.replies.plinkAdded(escapeHtml(project.name)));
    });

    bot.command('context', async (ctx) => {
      const match = /^(\S+)\s*([\s\S]*)$/.exec(argsOf(ctx));
      if (!match) throw new UserError((m) => m.replies.contextFormat);

      const project = await this.projects.get(ctx.user.id, match[1]);
      const newContext = match[2].trim();

      if (newContext) {
        await this.projects.setContext(project, newContext);
        await replyHtml(ctx, ctx.m.replies.contextReplaced(escapeHtml(project.name), newContext.length, project.slug));
        return;
      }

      if (!project.context) {
        await replyHtml(ctx, ctx.m.replies.noContext(project.slug));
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
      const hint = project ? ctx.m.replies.promptHasState : ctx.m.replies.promptNoProject;
      const steps = [...ctx.m.replies.promptSteps, hint];

      await this.telegram.sendDocument(ctx.chat!.id, prompt, filename);
      await replyHtml(ctx, steps.join('\n'));
    });
  }
}
