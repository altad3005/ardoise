import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../database/generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';
import { rethrowUniqueViolation } from '../../database/unique-violation.js';
import { EveningNotFoundError } from '../domain/evening.js';
import { SaleConflictError, type Sale, type StockConsumption } from '../domain/sale.js';
import { SaleRepository } from '../domain/sale.repository.js';

interface LockedProduct {
  productId: string;
  averageUnitCostCents: Prisma.Decimal | null;
}

@Injectable()
export class PrismaSaleRepository extends SaleRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findById(associationId: string, eveningId: string, saleId: string): Promise<Sale | null> {
    const sale = await this.prisma.sale.findFirst({
      where: { id: saleId, eveningId, evening: { associationId } },
      include: { lines: { omit: { saleId: true } } },
    });
    return sale ? { ...sale, associationId } : null;
  }

  async record(sale: Sale, consumptions: readonly StockConsumption[]): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await lockOpenEvening(transaction, sale);
      await createSale(transaction, sale);
      await consumeStock(transaction, sale, consumptions);
    });
  }
}

// The shared lock lets bartenders sell at the same time but makes a closing wait for them.
async function lockOpenEvening(transaction: Prisma.TransactionClient, sale: Sale): Promise<void> {
  const openEvenings = await transaction.$queryRaw<unknown[]>`
    SELECT "id" FROM "bar"."evenings"
    WHERE "id" = ${sale.eveningId}::uuid
      AND "association_id" = ${sale.associationId}::uuid
      AND "status" = 'OPEN'
    FOR SHARE`;
  if (openEvenings.length === 0) {
    throw new EveningNotFoundError();
  }
}

async function createSale(
  transaction: Prisma.TransactionClient,
  { associationId: _associationId, lines, ...sale }: Sale,
): Promise<void> {
  await rethrowUniqueViolation(
    transaction.sale.create({ data: { ...sale, lines: { create: lines } } }),
    () => new SaleConflictError(),
  );
}

async function consumeStock(
  transaction: Prisma.TransactionClient,
  { associationId, bartenderId, confirmedAt }: Sale,
  consumptions: readonly StockConsumption[],
): Promise<void> {
  if (consumptions.length === 0) {
    return;
  }
  const products = await lockProducts(
    transaction,
    associationId,
    consumptions.map((consumption) => consumption.productId),
  );
  const unitCosts = new Map(
    products.map((product) => [product.productId, product.averageUnitCostCents]),
  );
  await transaction.stockMovement.createMany({
    data: consumptions.map(({ saleLineId, productId, quantity }) => ({
      id: randomUUID(),
      associationId,
      productId,
      type: 'SALE',
      quantity: -quantity,
      unitCostCents: unitCosts.get(productId) ?? null,
      sourceId: saleLineId,
      authorId: bartenderId,
      occurredAt: confirmedAt,
    })),
  });
  for (const { productId, quantity } of consumptions) {
    await transaction.associationProduct.update({
      where: { associationId_productId: { associationId, productId } },
      data: { currentStock: { decrement: quantity } },
    });
  }
}

// Locking in a constant order keeps two sales of the same products from deadlocking (ENF-12).
function lockProducts(
  transaction: Prisma.TransactionClient,
  associationId: string,
  productIds: readonly string[],
): Promise<LockedProduct[]> {
  return transaction.$queryRaw<LockedProduct[]>`
    SELECT "product_id" AS "productId", "average_unit_cost_cents" AS "averageUnitCostCents"
    FROM "bar"."association_products"
    WHERE "association_id" = ${associationId}::uuid
      AND "product_id" = ANY(${productIds}::uuid[])
    ORDER BY "product_id"
    FOR UPDATE`;
}
