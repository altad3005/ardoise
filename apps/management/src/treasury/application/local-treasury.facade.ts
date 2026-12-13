import { Injectable } from '@nestjs/common';
import { AccountRepository } from '../domain/account.repository.js';
import { ProjectRepository } from '../domain/project.repository.js';
import { TreasuryFacade, type EveningFunding } from '../public/treasury.facade.js';
import { GetSettings } from './get-settings.use-case.js';

@Injectable()
export class LocalTreasuryFacade extends TreasuryFacade {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly accounts: AccountRepository,
    private readonly getSettings: GetSettings,
  ) {
    super();
  }

  async getEveningFunding(associationId: string): Promise<EveningFunding> {
    const [projects, accounts, settings] = await Promise.all([
      this.projects.findAll(associationId),
      this.accounts.findAll(associationId),
      this.getSettings.execute(associationId),
    ]);
    return {
      projects: projects.filter((project) => project.isActive).map(toChoice),
      cashAccounts: accounts
        .filter((account) => account.type === 'CASH' && account.isActive)
        .map(toChoice),
      defaultProjectId: settings.defaultProjectId,
      defaultCashAccountId: settings.defaultCashAccountId,
    };
  }
}

function toChoice({ id, name }: { id: string; name: string }) {
  return { id, name };
}
