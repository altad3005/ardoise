import { Injectable } from '@nestjs/common';
import type { EveningOpeningOptions } from '@ardoise/types';
import { TreasuryFacade } from '../../treasury/public/treasury.facade.js';
import { EveningRepository } from '../domain/evening.repository.js';

@Injectable()
export class GetEveningOpeningOptions {
  constructor(
    private readonly evenings: EveningRepository,
    private readonly treasury: TreasuryFacade,
  ) {}

  async execute(associationId: string): Promise<EveningOpeningOptions> {
    const funding = await this.treasury.getEveningFunding(associationId);
    const openEvenings = await this.evenings.findOpen(associationId);
    const usedCashAccountIds = new Set(openEvenings.map((evening) => evening.cashAccountId));
    return {
      ...funding,
      cashAccounts: funding.cashAccounts.map((account) => ({
        ...account,
        isAvailable: !usedCashAccountIds.has(account.id),
      })),
    };
  }
}
