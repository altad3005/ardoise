import type { Packaging } from '../domain/packaging.js';
import { PackagingRepository } from '../domain/packaging.repository.js';

export class InMemoryPackagingRepository extends PackagingRepository {
  private packagings: Packaging[];

  constructor(packagings: readonly Packaging[]) {
    super();
    this.packagings = [...packagings];
  }

  async findByProduct(associationId: string, productId: string): Promise<Packaging[]> {
    return this.packagings
      .filter(
        (packaging) =>
          packaging.productId === productId && packaging.associationId === associationId,
      )
      .toSorted(bySizeThenLabel);
  }

  async existsWithLabel(associationId: string, productId: string, label: string): Promise<boolean> {
    return (await this.findByProduct(associationId, productId)).some(
      (packaging) => packaging.label === label,
    );
  }

  async create(packaging: Packaging): Promise<void> {
    this.packagings.push(packaging);
  }

  async delete(associationId: string, productId: string, packagingId: string): Promise<boolean> {
    const remaining = this.packagings.filter(
      (packaging) =>
        packaging.id !== packagingId ||
        packaging.productId !== productId ||
        packaging.associationId !== associationId,
    );
    const isDeleted = remaining.length < this.packagings.length;
    this.packagings = remaining;
    return isDeleted;
  }
}

function bySizeThenLabel(first: Packaging, second: Packaging): number {
  return first.unitCount - second.unitCount || first.label.localeCompare(second.label);
}
