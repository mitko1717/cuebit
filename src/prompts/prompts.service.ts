import { Injectable } from '@nestjs/common';
import { CHECK_TYPES, isAdminOnlyCheck } from '../checks/check-handlers';
import type { Project } from '../entities/project.entity';
import { KINDS } from '../entities/types';
import type { User } from '../entities/user.entity';
import type { Lang } from '../i18n/i18n';
import { TransferService } from '../items/transfer.service';
import { enPrompt } from './templates/en';
import type { PromptTemplate } from './templates/prompt-template';
import { ukPrompt } from './templates/uk';

const TEMPLATES: Record<Lang, PromptTemplate> = { uk: ukPrompt, en: enPrompt };

const asCode = (values: readonly string[]) => values.map((value) => `\`${value}\``).join(', ');

/**
 * Builds the prompt the user gives to an AI agent that knows the project (ideally the agent the
 * project was built with). The agent returns a JSON file that the bot imports: project context + notifications.
 */
@Injectable()
export class PromptsService {
  constructor(private readonly transfer: TransferService) {}

  async agentPrompt(user: User, project: Project | null): Promise<string> {
    const template = TEMPLATES[user.language as Lang] ?? ukPrompt;
    const current = project ? await this.transfer.export(user, project.slug) : null;
    const slug = project?.slug ?? '<slug>';
    const target = project ? template.projectTarget(project.name, project.slug) : template.genericTarget;
    const kinds = asCode(KINDS.filter((kind) => kind !== 'digest'));
    const checkTypes = asCode(CHECK_TYPES.filter((type) => !isAdminOnlyCheck(type)));

    const sections = [
      template.intro(target),
      template.contextGuide,
      template.notificationsGuide,
      template.formatSpec({ slug, timezone: user.timezone, kinds, checkTypes }),
      current ? template.currentState(JSON.stringify(current, null, 2)) : template.newProjectNote,
      template.returnSection(slug),
    ];

    return sections.join('\n\n');
  }
}
