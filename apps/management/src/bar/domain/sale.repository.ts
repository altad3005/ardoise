import type { Sale, StockConsumption } from './sale.js';

export abstract class SaleRepository {
  abstract findById(associationId: string, eveningId: string, saleId: string): Promise<Sale | null>;

  /**
   * Records the sale and its stock movements together, or nothing at all.
   * Throws EveningNotFoundError if the evening is no longer open and
   * SaleConflictError if the sale identifier is already used.
   */
  abstract record(sale: Sale, consumptions: readonly StockConsumption[]): Promise<void>;
}
