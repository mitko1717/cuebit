import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserError } from '../common/user-error';
import { appConfig } from '../config/app.config';
import { Project } from '../entities/project.entity';
import type { Link } from '../entities/types';

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/;

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project) private readonly projects: Repository<Project>,
    @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
  ) {}

  list(userId: number): Promise<Project[]> {
    return this.projects.find({ where: { userId }, order: { slug: 'ASC' } });
  }

  find(userId: number, slug: string): Promise<Project | null> {
    return this.projects.findOneBy({ userId, slug: slug.toLowerCase() });
  }

  async get(userId: number, slug: string): Promise<Project> {
    const project = await this.find(userId, slug);

    if (!project) {
      throw new UserError(`Немає проєкту «${slug}». Створи: /project ${slug} 📁 Назва`);
    }

    return project;
  }

  async upsert(
    userId: number,
    input: { slug: string; name: string; emoji?: string; links?: Link[]; context?: string },
  ): Promise<Project> {
    const slug = input.slug.toLowerCase();

    if (!SLUG_RE.test(slug)) {
      throw new UserError(`Некоректний slug «${input.slug}»: латиниця, цифри, - або _, до 32 символів`);
    }

    const project = (await this.find(userId, slug)) ?? this.projects.create({ userId, slug, links: [], context: '' });

    project.name = input.name;
    project.emoji = input.emoji || project.emoji || '📁';

    if (input.links) {
      project.links = input.links;
    }

    if (input.context !== undefined && input.context !== project.context) {
      this.assignContext(project, input.context);
    }

    return this.projects.save(project);
  }

  async addLink(project: Project, link: Link): Promise<Project> {
    project.links = [...project.links, link];

    return this.projects.save(project);
  }

  async removeLink(project: Project, index: number): Promise<Project> {
    if (!project.links[index]) {
      throw new UserError('Немає посилання з таким номером');
    }

    project.links = project.links.filter((_, position) => position !== index);

    return this.projects.save(project);
  }

  async setContext(project: Project, context: string): Promise<Project> {
    this.assignContext(project, context);

    return this.projects.save(project);
  }

  private assignContext(project: Project, context: string): void {
    const trimmed = context.trim();

    if (trimmed.length > this.config.maxContextChars) {
      throw new UserError(`Контекст задовгий: ${trimmed.length} символів, максимум ${this.config.maxContextChars}`);
    }

    project.context = trimmed;
    project.contextUpdatedAt = new Date();
  }

  async remove(project: Project): Promise<void> {
    await this.projects.delete({ id: project.id });
  }
}
