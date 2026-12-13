import { Injectable } from '@nestjs/common';
import type { SaleItem } from '../domain/sale-item.js';
import { SaleItemRepository } from '../domain/sale-item.repository.js';
import { ensureActiveSaleItems } from './ensure-active-sale-items.js';

@Injectable()
export class ComposeMenu {
  constructor(private readonly saleItems: SaleItemRepository) {}

  async execute(associationId: string, saleItemIds: readonly string[]): Promise<SaleItem[]> {
    await ensureActiveSaleItems(this.saleItems, associationId, saleItemIds);
    await this.saleItems.replaceMenu(associationId, saleItemIds);
    return this.saleItems.findOnMenu(associationId);
  }
}
