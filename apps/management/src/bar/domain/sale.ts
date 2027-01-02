import type { PaymentStatus } from '@ardoise/types';

export interface SaleLine {
  id: string;
  saleItemId: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Sale {
  id: string;
  associationId: string;
  eveningId: string;
  bartenderId: string;
  confirmedAt: Date;
  paymentStatus: PaymentStatus;
  lines: SaleLine[];
}

export interface StockConsumption {
  saleLineId: string;
  productId: string;
  quantity: number;
}

export function saleTotalCents(sale: Sale): number {
  return sale.lines.reduce((total, line) => total + line.quantity * line.unitPriceCents, 0);
}

export class SaleItemNotOnMenuError extends Error {
  constructor() {
    super('Sale item not on the menu of the evening');
  }
}

export class SaleConflictError extends Error {
  constructor() {
    super('Another sale is already recorded under this identifier');
  }
}
