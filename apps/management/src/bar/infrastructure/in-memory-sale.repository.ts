import { SaleConflictError, type Sale, type StockConsumption } from '../domain/sale.js';
import { SaleRepository } from '../domain/sale.repository.js';

export class InMemorySaleRepository extends SaleRepository {
  readonly recorded: Sale[] = [];
  readonly consumptions: StockConsumption[] = [];

  async findById(associationId: string, eveningId: string, saleId: string): Promise<Sale | null> {
    return (
      this.recorded.find(
        (sale) =>
          sale.id === saleId &&
          sale.associationId === associationId &&
          sale.eveningId === eveningId,
      ) ?? null
    );
  }

  async record(sale: Sale, consumptions: readonly StockConsumption[]): Promise<void> {
    if (this.recorded.some((recorded) => recorded.id === sale.id)) {
      throw new SaleConflictError();
    }
    this.recorded.push(sale);
    this.consumptions.push(...consumptions);
  }
}
