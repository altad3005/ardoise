import { SaleItemInactiveError, SaleItemNotFoundError } from '../domain/sale-item.js';
import type { SaleItemRepository } from '../domain/sale-item.repository.js';

export async function ensureActiveSaleItems(
  saleItems: SaleItemRepository,
  associationId: string,
  saleItemIds: readonly string[],
): Promise<void> {
  for (const saleItemId of saleItemIds) {
    const saleItem = await saleItems.findById(associationId, saleItemId);
    if (!saleItem) {
      throw new SaleItemNotFoundError();
    }
    if (!saleItem.isActive) {
      throw new SaleItemInactiveError();
    }
  }
}
