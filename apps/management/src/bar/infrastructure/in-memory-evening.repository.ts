import type { EveningMenuItem } from '@ardoise/types';
import type { Evening, EveningWithMenu } from '../domain/evening.js';
import { EveningRepository } from '../domain/evening.repository.js';
import type { SaleItem } from '../domain/sale-item.js';

export class InMemoryEveningRepository extends EveningRepository {
  private readonly evenings: Evening[];
  private readonly menus = new Map<string, readonly EveningMenuItem[]>();

  constructor(
    evenings: readonly Evening[] = [],
    private readonly saleItems: readonly SaleItem[] = [],
  ) {
    super();
    this.evenings = [...evenings];
  }

  async findOpen(associationId: string): Promise<Evening[]> {
    return this.evenings
      .filter((evening) => evening.associationId === associationId && evening.status === 'OPEN')
      .toSorted((first, second) => first.openedAt.getTime() - second.openedAt.getTime());
  }

  async findOpenWithMenu(
    associationId: string,
    eveningId: string,
  ): Promise<EveningWithMenu | null> {
    const openEvenings = await this.findOpen(associationId);
    const evening = openEvenings.find((candidate) => candidate.id === eveningId);
    if (!evening) {
      return null;
    }
    const menu = (this.menus.get(eveningId) ?? []).map((item) => ({
      ...item,
      name: this.saleItems.find((saleItem) => saleItem.id === item.saleItemId)?.name ?? '',
    }));
    return { ...evening, menu };
  }

  async create(evening: Evening, menu: readonly EveningMenuItem[]): Promise<void> {
    this.evenings.push(evening);
    this.menus.set(evening.id, menu);
  }

  menuOf(eveningId: string): readonly EveningMenuItem[] | undefined {
    return this.menus.get(eveningId);
  }
}
