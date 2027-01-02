const STOCK_QUANTITY_PRECISION = 10_000;

export function multiplyStockQuantity(stockQuantity: number, times: number): number {
  return Math.round(stockQuantity * times * STOCK_QUANTITY_PRECISION) / STOCK_QUANTITY_PRECISION;
}
