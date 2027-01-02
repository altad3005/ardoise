import type { NewSale } from '@ardoise/types';
import { beforeEach, describe, expect, it } from 'vitest';
import { EveningNotFoundError, type Evening } from '../domain/evening.js';
import type { SaleItem } from '../domain/sale-item.js';
import { SaleConflictError, SaleItemNotOnMenuError } from '../domain/sale.js';
import { InMemoryEveningRepository } from '../infrastructure/in-memory-evening.repository.js';
import { InMemorySaleItemRepository } from '../infrastructure/in-memory-sale-item.repository.js';
import { InMemorySaleRepository } from '../infrastructure/in-memory-sale.repository.js';
import { ConfirmSale } from './confirm-sale.use-case.js';

const associationId = 'a55c1a7e-0000-4000-8000-000000000001';
const otherAssociationId = 'b0000000-0000-4000-8000-000000000002';
const bartenderId = 'b1000000-0000-4000-8000-000000000001';

const evening: Evening = {
  id: 'a1000000-0000-4000-8000-000000000001',
  associationId,
  name: 'Bar du vendredi',
  date: '2026-12-11',
  projectId: 'f2000000-0000-4000-8000-000000000001',
  cashAccountId: 'd0000000-0000-4000-8000-000000000001',
  openingFloatCents: 5000,
  status: 'OPEN',
  openedAt: new Date('2026-12-11T19:00:00Z'),
};

const pastis: SaleItem = {
  id: 'e0000000-0000-4000-8000-000000000001',
  associationId,
  productId: 'c0000000-0000-4000-8000-000000000017',
  name: 'Verre de pastis',
  consumedQuantity: 0.1,
  basePriceCents: 150,
  isActive: true,
  menuPosition: 0,
};
const entryTicket: SaleItem = {
  ...pastis,
  id: 'e0000000-0000-4000-8000-000000000002',
  productId: null,
  name: 'Entrée',
  consumedQuantity: null,
};
const offMenuItem: SaleItem = { ...pastis, id: 'e0000000-0000-4000-8000-000000000003' };

const newSale: NewSale = {
  id: '5a1e0000-0000-4000-8000-000000000001',
  lines: [
    { saleItemId: pastis.id, quantity: 3 },
    { saleItemId: entryTicket.id, quantity: 2 },
  ],
};

let sales: InMemorySaleRepository;

async function confirm(sale: NewSale, eveningChanges: Partial<Evening> = {}) {
  const saleItems = [pastis, entryTicket, offMenuItem];
  const evenings = new InMemoryEveningRepository([], saleItems);
  await evenings.create({ ...evening, ...eveningChanges }, [
    { saleItemId: pastis.id, priceCents: 200 },
    { saleItemId: entryTicket.id, priceCents: 500 },
  ]);
  return new ConfirmSale(evenings, new InMemorySaleItemRepository(saleItems), sales).execute(
    { associationId, eveningId: evening.id, bartenderId },
    sale,
  );
}

beforeEach(() => {
  sales = new InMemorySaleRepository();
});

describe('ConfirmSale', () => {
  it('records a paid sale with its bartender, time and evening prices', async () => {
    const sale = await confirm(newSale);

    expect(sale).toMatchObject({
      id: newSale.id,
      eveningId: evening.id,
      bartenderId,
      paymentStatus: 'PAID',
      lines: [
        { saleItemId: pastis.id, quantity: 3, unitPriceCents: 200 },
        { saleItemId: entryTicket.id, quantity: 2, unitPriceCents: 500 },
      ],
    });
    expect(sale.confirmedAt).toBeInstanceOf(Date);
    expect(sales.recorded).toEqual([sale]);
  });

  it('consumes the exact stock of the items that have one', async () => {
    const sale = await confirm(newSale);

    expect(sales.consumptions).toEqual([
      { saleLineId: sale.lines[0]?.id, productId: pastis.productId, quantity: 0.3 },
    ]);
  });

  it('records the same sale only once when it is sent again', async () => {
    const first = await confirm(newSale);
    const reordered = { ...newSale, lines: newSale.lines.toReversed() };

    expect(await confirm(reordered)).toEqual(first);
    expect(sales.recorded).toHaveLength(1);
  });

  it('gives back the recorded sale even after the evening was closed', async () => {
    const first = await confirm(newSale);

    expect(await confirm(newSale, { status: 'CLOSED' })).toEqual(first);
  });

  it('rejects another order sent under the identifier of a recorded sale', async () => {
    await confirm(newSale);

    await expect(
      confirm({ ...newSale, lines: [{ saleItemId: pastis.id, quantity: 4 }] }),
    ).rejects.toBeInstanceOf(SaleConflictError);
  });

  it.each([
    ['a closed evening', { status: 'CLOSED' as const }],
    ['the evening of another association', { associationId: otherAssociationId }],
  ])('rejects a sale in %s', async (_case, changes) => {
    await expect(confirm(newSale, changes)).rejects.toBeInstanceOf(EveningNotFoundError);
    expect(sales.recorded).toEqual([]);
  });

  it('rejects an item that is not on the evening menu', async () => {
    await expect(
      confirm({ ...newSale, lines: [{ saleItemId: offMenuItem.id, quantity: 1 }] }),
    ).rejects.toBeInstanceOf(SaleItemNotOnMenuError);
    expect(sales.recorded).toEqual([]);
  });
});
