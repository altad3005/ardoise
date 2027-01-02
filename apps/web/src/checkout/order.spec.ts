import type { CheckoutItem } from '@ardoise/types';
import { describe, expect, it } from 'vitest';
import {
  addOne,
  emptyOrder,
  orderItemCount,
  orderTotalCents,
  removeOne,
  toOrderLines,
} from './order.ts';

const beer: CheckoutItem = { saleItemId: 'beer', name: 'Jupiler 25 cl', priceCents: 150 };
const cola: CheckoutItem = { saleItemId: 'cola', name: 'Coca 25 cl', priceCents: 110 };
const menu = [beer, cola];

const orderOf = (...saleItemIds: string[]) => saleItemIds.reduce(addOne, emptyOrder);

describe('order', () => {
  it('groups the same item on one line, in the order items were first added', () => {
    expect(toOrderLines(orderOf('cola', 'beer', 'cola'), menu)).toEqual([
      { ...cola, quantity: 2, totalCents: 220 },
      { ...beer, quantity: 1, totalCents: 150 },
    ]);
  });

  it('adds up the total and the number of items', () => {
    const lines = toOrderLines(orderOf('beer', 'beer', 'cola'), menu);

    expect(orderTotalCents(lines)).toBe(410);
    expect(orderItemCount(lines)).toBe(3);
  });

  it('drops the line when its last item is removed', () => {
    const order = orderOf('beer', 'beer');

    expect(removeOne(order, 'beer')).toEqual(new Map([['beer', 1]]));
    expect(removeOne(removeOne(order, 'beer'), 'beer')).toEqual(emptyOrder);
  });

  it('leaves the original order untouched', () => {
    const order = orderOf('beer');
    addOne(order, 'beer');
    removeOne(order, 'beer');

    expect(order).toEqual(new Map([['beer', 1]]));
  });

  it('follows the current menu: new prices apply and withdrawn items disappear', () => {
    const lines = toOrderLines(orderOf('beer', 'cola'), [{ ...beer, priceCents: 200 }]);

    expect(lines).toEqual([{ ...beer, priceCents: 200, quantity: 1, totalCents: 200 }]);
  });
});
