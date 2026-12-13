import type { Packaging } from './packaging.js';

export abstract class PackagingRepository {
  abstract findByProduct(associationId: string, productId: string): Promise<Packaging[]>;

  abstract existsWithLabel(
    associationId: string,
    productId: string,
    label: string,
  ): Promise<boolean>;

  abstract create(packaging: Packaging): Promise<void>;

  abstract delete(associationId: string, productId: string, packagingId: string): Promise<boolean>;
}
