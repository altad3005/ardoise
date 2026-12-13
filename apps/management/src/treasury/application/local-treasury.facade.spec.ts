import { expect, it } from 'vitest';
import type { Account } from '../domain/account.js';
import type { Project } from '../domain/project.js';
import { InMemoryAccountRepository } from '../infrastructure/in-memory-account.repository.js';
import { InMemoryProjectRepository } from '../infrastructure/in-memory-project.repository.js';
import { InMemorySettingsRepository } from '../infrastructure/in-memory-settings.repository.js';
import { GetSettings } from './get-settings.use-case.js';
import { LocalTreasuryFacade } from './local-treasury.facade.js';

const associationId = 'a55c1a7e-0000-4000-8000-000000000001';
const otherAssociationId = 'b0000000-0000-4000-8000-000000000002';

const bar: Project = {
  id: 'f2000000-0000-4000-8000-000000000001',
  associationId,
  categoryId: 'f1000000-0000-4000-8000-000000000001',
  name: 'Bar',
  isActive: true,
};

const cashRegister: Account = {
  id: 'e0000000-0000-4000-8000-000000000001',
  associationId,
  name: 'Caisse du bar',
  type: 'CASH',
  openingBalanceCents: 15000,
  isActive: true,
};

it('offers only the active projects and cash accounts of the association, without balances', async () => {
  const settings = new InMemorySettingsRepository();
  await settings.save({
    associationId,
    defaultProjectId: bar.id,
    stockProjectId: null,
    defaultCashAccountId: cashRegister.id,
  });
  const facade = new LocalTreasuryFacade(
    new InMemoryProjectRepository([
      bar,
      { ...bar, id: 'f2000000-0000-4000-8000-000000000002', name: 'Ancien', isActive: false },
      { ...bar, id: 'f2000000-0000-4000-8000-000000000003', associationId: otherAssociationId },
    ]),
    new InMemoryAccountRepository([
      cashRegister,
      { ...cashRegister, id: 'e0000000-0000-4000-8000-000000000002', type: 'BANK' },
      { ...cashRegister, id: 'e0000000-0000-4000-8000-000000000003', isActive: false },
      {
        ...cashRegister,
        id: 'e0000000-0000-4000-8000-000000000004',
        associationId: otherAssociationId,
      },
    ]),
    new GetSettings(settings),
  );

  expect(await facade.getEveningFunding(associationId)).toEqual({
    projects: [{ id: bar.id, name: 'Bar' }],
    cashAccounts: [{ id: cashRegister.id, name: 'Caisse du bar' }],
    defaultProjectId: bar.id,
    defaultCashAccountId: cashRegister.id,
  });
});
