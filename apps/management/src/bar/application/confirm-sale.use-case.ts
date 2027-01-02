import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { CheckoutItem, NewSale } from '@ardoise/types';
import { EveningNotFoundError } from '../domain/evening.js';
import { EveningRepository } from '../domain/evening.repository.js';
import { SaleItemNotFoundError } from '../domain/sale-item.js';
import { SaleItemRepository } from '../domain/sale-item.repository.js';
import {
  SaleConflictError,
  SaleItemNotOnMenuError,
  type Sale,
  type SaleLine,
  type StockConsumption,
} from '../domain/sale.js';
import { SaleRepository } from '../domain/sale.repository.js';
import { multiplyStockQuantity } from '../domain/stock-quantity.js';

export interface SaleContext {
  associationId: string;
  eveningId: string;
  bartenderId: string;
}

@Injectable()
export class ConfirmSale {
  constructor(
    private readonly evenings: EveningRepository,
    private readonly saleItems: SaleItemRepository,
    private readonly sales: SaleRepository,
  ) {}

  async execute(context: SaleContext, newSale: NewSale): Promise<Sale> {
    const recordedSale = await this.findRecorded(context, newSale);
    if (recordedSale) {
      return recordedSale;
    }

    const evening = await this.evenings.findOpenWithMenu(context.associationId, context.eveningId);
    if (!evening) {
      throw new EveningNotFoundError();
    }
    const sale: Sale = {
      ...context,
      id: newSale.id,
      confirmedAt: new Date(),
      paymentStatus: 'PAID',
      lines: toSaleLines(newSale, evening.menu),
    };
    const consumptions = await this.consumptionsOf(sale);

    try {
      await this.sales.record(sale, consumptions);
      return sale;
    } catch (error) {
      const concurrentSale =
        error instanceof SaleConflictError && (await this.findRecorded(context, newSale));
      if (concurrentSale) {
        return concurrentSale;
      }
      throw error;
    }
  }

  private async findRecorded(
    { associationId, eveningId }: SaleContext,
    newSale: NewSale,
  ): Promise<Sale | null> {
    const sale = await this.sales.findById(associationId, eveningId, newSale.id);
    if (sale && !hasSameLines(sale, newSale)) {
      throw new SaleConflictError();
    }
    return sale;
  }

  private async consumptionsOf({ associationId, lines }: Sale): Promise<StockConsumption[]> {
    const consumptions: StockConsumption[] = [];
    for (const line of lines) {
      const saleItem = await this.saleItems.findById(associationId, line.saleItemId);
      if (!saleItem) {
        throw new SaleItemNotFoundError();
      }
      if (saleItem.productId !== null && saleItem.consumedQuantity !== null) {
        consumptions.push({
          saleLineId: line.id,
          productId: saleItem.productId,
          quantity: multiplyStockQuantity(saleItem.consumedQuantity, line.quantity),
        });
      }
    }
    return consumptions;
  }
}

function toSaleLines(newSale: NewSale, menu: readonly CheckoutItem[]): SaleLine[] {
  return newSale.lines.map(({ saleItemId, quantity }) => {
    const menuItem = menu.find((item) => item.saleItemId === saleItemId);
    if (!menuItem) {
      throw new SaleItemNotOnMenuError();
    }
    return { id: randomUUID(), saleItemId, quantity, unitPriceCents: menuItem.priceCents };
  });
}

function hasSameLines(sale: Sale, newSale: NewSale): boolean {
  return (
    sale.lines.length === newSale.lines.length &&
    newSale.lines.every(({ saleItemId, quantity }) =>
      sale.lines.some((line) => line.saleItemId === saleItemId && line.quantity === quantity),
    )
  );
}
