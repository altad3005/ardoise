import type { EveningMenuItem } from '@ardoise/types';
import type { Evening } from '../domain/evening.js';
import { EveningRepository } from '../domain/evening.repository.js';

export class InMemoryEveningRepository extends EveningRepository {
  private readonly evenings: Evening[];
  private readonly menus = new Map<string, readonly EveningMenuItem[]>();

  constructor(evenings: readonly Evening[] = []) {
    super();
    this.evenings = [...evenings];
  }

  async findOpen(associationId: string): Promise<Evening[]> {
    return this.evenings
      .filter((evening) => evening.associationId === associationId && evening.status === 'OPEN')
      .toSorted((first, second) => first.openedAt.getTime() - second.openedAt.getTime());
  }

  async create(evening: Evening, menu: readonly EveningMenuItem[]): Promise<void> {
    this.evenings.push(evening);
    this.menus.set(evening.id, menu);
  }

  menuOf(eveningId: string): readonly EveningMenuItem[] | undefined {
    return this.menus.get(eveningId);
  }
}
