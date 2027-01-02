import type { CheckoutItem } from '@ardoise/types';

export type Order = ReadonlyMap<string, number>;

export interface OrderLine extends CheckoutItem {
  quantity: number;
  totalCents: number;
}

export const emptyOrder: Order = new Map();

export function addOne(order: Order, saleItemId: string): Order {
  return new Map(order).set(saleItemId, (order.get(saleItemId) ?? 0) + 1);
}

export function removeOne(order: Order, saleItemId: string): Order {
  const quantity = (order.get(saleItemId) ?? 0) - 1;
  const remaining = new Map(order);
  if (quantity > 0) {
    remaining.set(saleItemId, quantity);
  } else {
    remaining.delete(saleItemId);
  }
  return remaining;
}

export function toOrderLines(order: Order, menu: readonly CheckoutItem[]): OrderLine[] {
  return [...order].flatMap(([saleItemId, quantity]) => {
    const item = menu.find((candidate) => candidate.saleItemId === saleItemId);
    return item ? [{ ...item, quantity, totalCents: item.priceCents * quantity }] : [];
  });
}

export function orderTotalCents(lines: readonly OrderLine[]): number {
  return lines.reduce((total, line) => total + line.totalCents, 0);
}

export function orderItemCount(lines: readonly OrderLine[]): number {
  return lines.reduce((count, line) => count + line.quantity, 0);
}
