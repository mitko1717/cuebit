import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DateTime } from 'luxon';
import { Repository } from 'typeorm';
import { UserError } from '../common/user-error';
import { appConfig } from '../config/app.config';
import { User } from '../entities/user.entity';
import { isLang, langFromTelegram, type Lang } from '../i18n/i18n';

export interface TelegramIdentity {
  id: number;
  username?: string;
  first_name?: string;
  language_code?: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(appConfig.KEY) private readonly config: ConfigType<typeof appConfig>,
  ) {}

  findByTelegramId(telegramId: number): Promise<User | null> {
    return this.users.findOneBy({ telegramId });
  }

  findById(id: number): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  isAdmin(telegramId: number): boolean {
    return this.config.adminIds.includes(telegramId);
  }

  /**
   * Returns the user, registering on first contact when registration is open (admins always may).
   * `created` lets the caller run onboarding.
   */
  async resolve(identity: TelegramIdentity, privateChatId: number): Promise<{ user: User; created: boolean } | null> {
    const existing = await this.findByTelegramId(identity.id);

    if (existing) {
      const refreshed = await this.refresh(existing, identity);
      return { user: refreshed, created: false };
    }

    const mayRegister = this.config.registrationOpen || this.isAdmin(identity.id);
    if (!mayRegister) return null;

    const user = this.users.create({
      telegramId: identity.id,
      chatId: privateChatId,
      username: identity.username ?? null,
      firstName: identity.first_name ?? null,
      language: langFromTelegram(identity.language_code),
      role: this.isAdmin(identity.id) ? 'admin' : 'user',
      timezone: this.config.defaultTimezone,
    });

    return { user: await this.users.save(user), created: true };
  }

  /** Keeps profile and role in sync; a returning user who had blocked the bot is active again. */
  private async refresh(user: User, identity: TelegramIdentity): Promise<User> {
    const role = this.isAdmin(identity.id) ? 'admin' : 'user';
    const changed = user.username !== (identity.username ?? null)
      || user.firstName !== (identity.first_name ?? null)
      || user.role !== role
      || user.blockedAt !== null;

    if (!changed) return user;

    user.username = identity.username ?? null;
    user.firstName = identity.first_name ?? null;
    user.role = role;
    user.blockedAt = null;

    return this.users.save(user);
  }

  async setTimezone(user: User, timezone: string): Promise<User> {
    const isValid = DateTime.now().setZone(timezone).isValid;
    if (!isValid) throw new UserError((m) => m.users.unknownTimezone(timezone));

    user.timezone = timezone;

    return this.users.save(user);
  }

  async setHours(user: User, patch: { escalateHour?: number; defaultHour?: number }): Promise<User> {
    const hours = Object.values(patch);
    const isValid = hours.every((hour) => Number.isInteger(hour) && hour! >= 0 && hour! <= 23);
    if (!isValid) throw new UserError((m) => m.users.hourRange);

    Object.assign(user, patch);

    return this.users.save(user);
  }

  async setLanguage(user: User, language: Lang): Promise<User> {
    if (!isLang(language)) return user;

    user.language = language;

    return this.users.save(user);
  }

  async setChat(user: User, chatId: number): Promise<User> {
    user.chatId = chatId;

    return this.users.save(user);
  }

  async markBlocked(userId: number): Promise<void> {
    await this.users.update({ id: userId }, { blockedAt: new Date() });
  }

  async remove(user: User): Promise<void> {
    await this.users.delete({ id: user.id });
  }

  async stats(): Promise<{ total: number; active: number; blocked: number }> {
    const total = await this.users.count();
    const blocked = await this.users.createQueryBuilder('u').where('u.blocked_at is not null').getCount();

    return { total, active: total - blocked, blocked };
  }
}
