import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, LessThanOrEqual, Not, Repository } from 'typeorm';
import { Occurrence } from '../entities/occurrence.entity';
import type { Note } from '../entities/types';

@Injectable()
export class OccurrencesService {
  constructor(@InjectRepository(Occurrence) private readonly occurrences: Repository<Occurrence>) {}

  create(userId: number, itemId: number, title: string): Promise<Occurrence> {
    const occurrence = this.occurrences.create({ userId, itemId, title, status: 'error' });

    return this.occurrences.save(occurrence);
  }

  async update(occurrence: Occurrence, patch: Partial<Occurrence>): Promise<Occurrence> {
    const { item: _item, ...columns } = patch;

    await this.occurrences.update({ id: occurrence.id }, columns);

    return Object.assign(occurrence, columns);
  }

  find(userId: number, id: number): Promise<Occurrence | null> {
    return this.occurrences.findOneBy({ id, userId });
  }

  findByMessage(userId: number, chatId: number, messageId: number): Promise<Occurrence | null> {
    return this.occurrences.findOne({ where: { userId, chatId, messageId }, order: { id: 'DESC' } });
  }

  async addNote(occurrence: Occurrence, text: string): Promise<void> {
    const note: Note = { at: new Date().toISOString(), text };

    await this.occurrences
      .createQueryBuilder()
      .update()
      .set({ notes: () => `notes || :note::jsonb` })
      .setParameter('note', JSON.stringify([note]))
      .where('id = :id', { id: occurrence.id })
      .execute();
  }

  /** Still-open occurrences of an item — marked missed when a newer one is sent. */
  open(itemId: number): Promise<Occurrence[]> {
    return this.occurrences.find({ where: { itemId, status: In(['sent', 'snoozed']) }, order: { id: 'ASC' } });
  }

  dueSnoozed(now: Date): Promise<Occurrence[]> {
    return this.occurrences.find({
      where: { status: 'snoozed', snoozeUntil: LessThanOrEqual(now) },
      order: { id: 'ASC' },
    });
  }

  dueEscalations(now: Date): Promise<Occurrence[]> {
    return this.occurrences.find({
      where: { status: 'sent', escalatedAt: IsNull(), escalateAt: LessThanOrEqual(now) },
      order: { id: 'ASC' },
    });
  }

  failedSends(maxAttempts: number): Promise<Occurrence[]> {
    return this.occurrences
      .createQueryBuilder('o')
      .where(`o.status = 'error'`)
      .andWhere('o.attempts < :maxAttempts', { maxAttempts })
      .andWhere(`o.created_at > now() - interval '1 day'`)
      .orderBy('o.id')
      .getMany();
  }

  /** Unfinished regular notifications of a user (not checks / digests). */
  pending(userId: number): Promise<Occurrence[]> {
    return this.occurrences
      .createQueryBuilder('o')
      .innerJoin('o.item', 'item')
      .where('o.user_id = :userId', { userId })
      .andWhere(`o.status in ('sent', 'snoozed', 'problem')`)
      .andWhere(`item.kind not in ('check', 'digest')`)
      .orderBy('o.id')
      .getMany();
  }

  history(userId: number, limit: number, itemId?: number): Promise<Occurrence[]> {
    const where = itemId ? { userId, itemId } : { userId, status: Not('error' as const) };

    return this.occurrences.find({ where, order: { id: 'DESC' }, take: limit });
  }
}
