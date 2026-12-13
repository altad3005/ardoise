import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { NewEvening } from '@ardoise/types';
import { TreasuryFacade } from '../../treasury/public/treasury.facade.js';
import {
  CashAccountInUseError,
  DefaultProjectMissingError,
  EveningCashAccountNotFoundError,
  EveningProjectNotFoundError,
  type Evening,
} from '../domain/evening.js';
import { EveningRepository } from '../domain/evening.repository.js';
import { SaleItemRepository } from '../domain/sale-item.repository.js';
import { ensureActiveSaleItems } from './ensure-active-sale-items.js';

@Injectable()
export class OpenEvening {
  constructor(
    private readonly evenings: EveningRepository,
    private readonly saleItems: SaleItemRepository,
    private readonly treasury: TreasuryFacade,
  ) {}

  async execute(associationId: string, { menu, ...details }: NewEvening): Promise<Evening> {
    const funding = await this.treasury.getEveningFunding(associationId);
    const projectId = details.projectId ?? funding.defaultProjectId;
    if (!projectId) {
      throw new DefaultProjectMissingError();
    }
    if (!funding.projects.some((project) => project.id === projectId)) {
      throw new EveningProjectNotFoundError();
    }
    if (!funding.cashAccounts.some((account) => account.id === details.cashAccountId)) {
      throw new EveningCashAccountNotFoundError();
    }
    await this.ensureCashAccountIsFree(associationId, details.cashAccountId);
    await ensureActiveSaleItems(
      this.saleItems,
      associationId,
      menu.map((item) => item.saleItemId),
    );

    const evening: Evening = {
      id: randomUUID(),
      associationId,
      ...details,
      projectId,
      status: 'OPEN',
      openedAt: new Date(),
    };
    await this.evenings.create(evening, menu);
    return evening;
  }

  private async ensureCashAccountIsFree(associationId: string, cashAccountId: string) {
    const openEvenings = await this.evenings.findOpen(associationId);
    if (openEvenings.some((evening) => evening.cashAccountId === cashAccountId)) {
      throw new CashAccountInUseError();
    }
  }
}
