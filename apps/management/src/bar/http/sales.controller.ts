import {
  Body,
  ConflictException,
  Controller,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import { newSaleSchema, type BarSale, type NewSale } from '@ardoise/types';
import type { AssociationContext } from '../../association-context/association-context.js';
import { CurrentContext, RequireRoles } from '../../association-context/decorators.js';
import { ConfirmSale } from '../application/confirm-sale.use-case.js';
import { EveningNotFoundError } from '../domain/evening.js';
import { SaleItemNotFoundError } from '../domain/sale-item.js';
import {
  SaleConflictError,
  SaleItemNotOnMenuError,
  saleTotalCents,
  type Sale,
} from '../domain/sale.js';

const eveningIdPipe = new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND });

@Controller('evenings/:eveningId/sales')
export class SalesController {
  constructor(private readonly confirmSale: ConfirmSale) {}

  @Post()
  @RequireRoles('STOCK_MANAGER', 'BARTENDER')
  async confirm(
    @CurrentContext() { associationId, userId }: AssociationContext,
    @Param('eveningId', eveningIdPipe) eveningId: string,
    @Body({ schema: newSaleSchema }) newSale: NewSale,
  ): Promise<BarSale> {
    return toBarSale(
      await rethrowAsHttp(
        this.confirmSale.execute({ associationId, eveningId, bartenderId: userId }, newSale),
      ),
    );
  }
}

function toBarSale(sale: Sale): BarSale {
  return {
    id: sale.id,
    confirmedAt: sale.confirmedAt.toISOString(),
    paymentStatus: sale.paymentStatus,
    totalCents: saleTotalCents(sale),
  };
}

async function rethrowAsHttp<T>(operation: Promise<T>): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof EveningNotFoundError) {
      throw new NotFoundException(error.message);
    }
    if (error instanceof SaleConflictError) {
      throw new ConflictException(error.message);
    }
    if (error instanceof SaleItemNotOnMenuError || error instanceof SaleItemNotFoundError) {
      throw new UnprocessableEntityException(error.message);
    }
    throw error;
  }
}
