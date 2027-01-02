import type { NewEvening } from '@ardoise/types';
import { beforeEach, describe, expect, it } from 'vitest';
import { TreasuryFacade, type EveningFunding } from '../../treasury/public/treasury.facade.js';
import {
  CashAccountInUseError,
  DefaultProjectMissingError,
  EveningCashAccountNotFoundError,
  EveningNotFoundError,
  EveningProjectNotFoundError,
  type Evening,
} from '../domain/evening.js';
import {
  SaleItemInactiveError,
  SaleItemNotFoundError,
  type SaleItem,
} from '../domain/sale-item.js';
import { InMemoryEveningRepository } from '../infrastructure/in-memory-evening.repository.js';
import { InMemorySaleItemRepository } from '../infrastructure/in-memory-sale-item.repository.js';
import { GetEveningCheckout } from './get-evening-checkout.use-case.js';
import { GetEveningOpeningOptions } from './get-evening-opening-options.use-case.js';
import { ListOpenEvenings } from './list-open-evenings.use-case.js';
import { OpenEvening } from './open-evening.use-case.js';

const associationId = 'a55c1a7e-0000-4000-8000-000000000001';
const otherAssociationId = 'b0000000-0000-4000-8000-000000000002';
const unknownId = 'f0000000-0000-4000-8000-000000000099';

const barProject = { id: 'f2000000-0000-4000-8000-000000000001', name: 'Bar' };
const campProject = { id: 'f2000000-0000-4000-8000-000000000002', name: 'Camp' };
const mainRegister = { id: 'd0000000-0000-4000-8000-000000000001', name: 'Caisse du bar' };
const outdoorRegister = { id: 'd0000000-0000-4000-8000-000000000002', name: 'Bar extérieur' };

const funding: EveningFunding = {
  projects: [barProject, campProject],
  cashAccounts: [mainRegister, outdoorRegister],
  defaultProjectId: barProject.id,
  defaultCashAccountId: mainRegister.id,
};

const beer: SaleItem = {
  id: 'e0000000-0000-4000-8000-000000000001',
  associationId,
  productId: 'c0000000-0000-4000-8000-000000000001',
  name: 'Jupiler 25 cl',
  consumedQuantity: 1,
  basePriceCents: 150,
  isActive: true,
  menuPosition: 0,
};
const retiredItem: SaleItem = {
  ...beer,
  id: 'e0000000-0000-4000-8000-000000000002',
  isActive: false,
  menuPosition: null,
};
const foreignItem: SaleItem = {
  ...beer,
  id: 'e0000000-0000-4000-8000-000000000003',
  associationId: otherAssociationId,
};

const newEvening: NewEvening = {
  name: 'Bar du vendredi',
  date: '2026-12-11',
  projectId: campProject.id,
  cashAccountId: mainRegister.id,
  openingFloatCents: 5000,
  menu: [{ saleItemId: beer.id, priceCents: 200 }],
};

class FixedTreasuryFacade extends TreasuryFacade {
  constructor(private readonly eveningFunding: EveningFunding) {
    super();
  }

  async getEveningFunding(): Promise<EveningFunding> {
    return this.eveningFunding;
  }
}

let evenings: InMemoryEveningRepository;

const openEvening = (changes: Partial<NewEvening> = {}, eveningFunding = funding) =>
  new OpenEvening(
    evenings,
    new InMemorySaleItemRepository([beer, retiredItem, foreignItem]),
    new FixedTreasuryFacade(eveningFunding),
  ).execute(associationId, { ...newEvening, ...changes });

beforeEach(() => {
  evenings = new InMemoryEveningRepository();
});

describe('OpenEvening', () => {
  it('opens the evening with the confirmed menu and prices', async () => {
    const evening = await openEvening();

    expect(evening).toMatchObject({
      associationId,
      name: 'Bar du vendredi',
      date: '2026-12-11',
      projectId: campProject.id,
      cashAccountId: mainRegister.id,
      openingFloatCents: 5000,
      status: 'OPEN',
    });
    expect(await evenings.findOpen(associationId)).toEqual([evening]);
    expect(evenings.menuOf(evening.id)).toEqual(newEvening.menu);
  });

  it('charges an evening without project to the default project', async () => {
    expect((await openEvening({ projectId: null })).projectId).toBe(barProject.id);
  });

  it('rejects an evening without project when there is no default one', async () => {
    await expect(
      openEvening({ projectId: null }, { ...funding, defaultProjectId: null }),
    ).rejects.toBeInstanceOf(DefaultProjectMissingError);
  });

  it('rejects a project the treasury does not offer', async () => {
    await expect(openEvening({ projectId: unknownId })).rejects.toBeInstanceOf(
      EveningProjectNotFoundError,
    );
  });

  it('rejects a cash account the treasury does not offer', async () => {
    await expect(openEvening({ cashAccountId: unknownId })).rejects.toBeInstanceOf(
      EveningCashAccountNotFoundError,
    );
  });

  it('rejects a second open evening on the same cash account', async () => {
    await openEvening();

    await expect(openEvening({ name: 'Autre bar' })).rejects.toBeInstanceOf(CashAccountInUseError);
  });

  it('accepts a second open evening on another cash account', async () => {
    await openEvening();
    await openEvening({ cashAccountId: outdoorRegister.id });

    expect(await evenings.findOpen(associationId)).toHaveLength(2);
  });

  it.each([
    ['unknown', unknownId, SaleItemNotFoundError],
    ['foreign', foreignItem.id, SaleItemNotFoundError],
    ['inactive', retiredItem.id, SaleItemInactiveError],
  ])('rejects an %s sale item on the menu', async (_kind, saleItemId, expectedError) => {
    await expect(openEvening({ menu: [{ saleItemId, priceCents: 100 }] })).rejects.toBeInstanceOf(
      expectedError,
    );
    expect(await evenings.findOpen(associationId)).toEqual([]);
  });
});

describe('ListOpenEvenings', () => {
  it('leaves out closed evenings and those of other associations', async () => {
    const open = await openEvening();
    const closed: Evening = { ...open, id: unknownId, status: 'CLOSED' };
    const foreign: Evening = { ...open, associationId: otherAssociationId };
    const repository = new InMemoryEveningRepository([open, closed, foreign]);

    expect(await new ListOpenEvenings(repository).execute(associationId)).toEqual([open]);
  });
});

describe('GetEveningCheckout', () => {
  it('gives the evening with its named menu and evening prices', async () => {
    evenings = new InMemoryEveningRepository([], [beer]);
    const evening = await openEvening();

    expect(await new GetEveningCheckout(evenings).execute(associationId, evening.id)).toEqual({
      ...evening,
      menu: [{ saleItemId: beer.id, name: 'Jupiler 25 cl', priceCents: 200 }],
    });
  });

  it.each([
    ['a closed evening', { status: 'CLOSED' as const }],
    ['the evening of another association', { associationId: otherAssociationId }],
    ['an unknown evening', { id: unknownId }],
  ])('rejects %s', async (_case, changes) => {
    const evening = await openEvening();
    const repository = new InMemoryEveningRepository([{ ...evening, ...changes }]);

    await expect(
      new GetEveningCheckout(repository).execute(associationId, evening.id),
    ).rejects.toBeInstanceOf(EveningNotFoundError);
  });
});

describe('GetEveningOpeningOptions', () => {
  it('tells which cash accounts are already used by an open evening', async () => {
    await openEvening();

    const options = await new GetEveningOpeningOptions(
      evenings,
      new FixedTreasuryFacade(funding),
    ).execute(associationId);

    expect(options).toEqual({
      ...funding,
      cashAccounts: [
        { ...mainRegister, isAvailable: false },
        { ...outdoorRegister, isAvailable: true },
      ],
    });
  });
});
