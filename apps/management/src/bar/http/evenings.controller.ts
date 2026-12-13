import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  newEveningSchema,
  type BarEvening,
  type EveningOpeningOptions,
  type NewEvening,
} from '@ardoise/types';
import type { AssociationContext } from '../../association-context/association-context.js';
import { CurrentContext, RequireRoles } from '../../association-context/decorators.js';
import { GetEveningOpeningOptions } from '../application/get-evening-opening-options.use-case.js';
import { ListOpenEvenings } from '../application/list-open-evenings.use-case.js';
import { OpenEvening } from '../application/open-evening.use-case.js';
import {
  CashAccountInUseError,
  DefaultProjectMissingError,
  EveningCashAccountNotFoundError,
  EveningProjectNotFoundError,
  type Evening,
} from '../domain/evening.js';
import { SaleItemInactiveError, SaleItemNotFoundError } from '../domain/sale-item.js';

@Controller('evenings')
export class EveningsController {
  constructor(
    private readonly listOpenEvenings: ListOpenEvenings,
    private readonly getOpeningOptions: GetEveningOpeningOptions,
    private readonly openEvening: OpenEvening,
  ) {}

  @Get('open')
  @RequireRoles('STOCK_MANAGER', 'BARTENDER')
  async listOpen(@CurrentContext() context: AssociationContext): Promise<BarEvening[]> {
    const evenings = await this.listOpenEvenings.execute(context.associationId);
    return evenings.map(toBarEvening);
  }

  @Get('opening-options')
  @RequireRoles('STOCK_MANAGER')
  openingOptions(@CurrentContext() context: AssociationContext): Promise<EveningOpeningOptions> {
    return this.getOpeningOptions.execute(context.associationId);
  }

  @Post()
  @RequireRoles('STOCK_MANAGER')
  async open(
    @CurrentContext() context: AssociationContext,
    @Body({ schema: newEveningSchema }) newEvening: NewEvening,
  ): Promise<BarEvening> {
    return toBarEvening(
      await rethrowAsHttp(this.openEvening.execute(context.associationId, newEvening)),
    );
  }
}

function toBarEvening({
  associationId: _associationId,
  openedAt,
  ...evening
}: Evening): BarEvening {
  return { ...evening, openedAt: openedAt.toISOString() };
}

async function rethrowAsHttp<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (
      error instanceof EveningProjectNotFoundError ||
      error instanceof EveningCashAccountNotFoundError ||
      error instanceof SaleItemNotFoundError
    ) {
      throw new NotFoundException(error.message);
    }
    if (error instanceof CashAccountInUseError) {
      throw new ConflictException(error.message);
    }
    if (error instanceof DefaultProjectMissingError || error instanceof SaleItemInactiveError) {
      throw new UnprocessableEntityException(error.message);
    }
    throw error;
  }
}
