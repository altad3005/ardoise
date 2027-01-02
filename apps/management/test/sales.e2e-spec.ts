import {
  accountSchema,
  eveningSchema,
  productListSchema,
  projectCategorySchema,
  projectSchema,
  saleItemSchema,
  saleSchema,
  type BarEvening,
} from '@ardoise/types';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import {
  DEMO_ASSOCIATION_ID,
  DEMO_USER_ID,
} from '../src/association-context/demo-association-context.source.js';
import { EveningNotFoundError } from '../src/bar/domain/evening.js';
import { SaleRepository } from '../src/bar/domain/sale.repository.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { clearEvenings } from './clear-evenings.js';

const JUPILER = 'c0000000-0000-4000-8000-000000000001';
const DUVEL = 'c0000000-0000-4000-8000-000000000005';
const UNKNOWN_ID = 'f0000000-0000-4000-8000-000000000099';
const SALE_ID = '5a1e0000-0000-4000-8000-000000000001';

const saleId = (index: number) => `5a1e0000-0000-4000-8000-${String(index).padStart(12, '0')}`;

describe('Sales', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let evening: BarEvening;
  let jupilerId: string;
  let halfJupilerId: string;
  let duvelId: string;
  let ticketId: string;

  const server = () => app.getHttpServer();
  const post = async (path: string, body: object): Promise<unknown> =>
    (await request(server()).post(path).send(body)).body;
  const confirm = (
    lines: { saleItemId: string; quantity: number }[],
    id = SALE_ID,
    eveningId = evening.id,
  ) => request(server()).post(`/evenings/${eveningId}/sales`).send({ id, lines });
  const activate = async (productId: string) => {
    await request(server()).put(`/products/${productId}/activation`);
    return (await prisma.saleItem.findFirstOrThrow({ where: { productId } })).id;
  };
  const stockOf = async (productId: string) => {
    const { currentStock } = await prisma.associationProduct.findUniqueOrThrow({
      where: { associationId_productId: { associationId: DEMO_ASSOCIATION_ID, productId } },
    });
    return currentStock.toNumber();
  };

  const clearData = async () => {
    await clearEvenings(prisma);
    await prisma.saleItem.deleteMany();
    await prisma.associationProduct.deleteMany();
    await prisma.treasurySettings.deleteMany();
    await prisma.project.deleteMany();
    await prisma.projectCategory.deleteMany();
    await prisma.account.deleteMany();
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearData();
    const category = projectCategorySchema.parse(
      await post('/project-categories', { name: 'Bar' }),
    );
    const project = projectSchema.parse(
      await post('/projects', { name: 'Soirées hebdo', categoryId: category.id }),
    );
    const cashRegister = accountSchema.parse(
      await post('/accounts', { name: 'Caisse du bar', type: 'CASH', openingBalanceCents: 0 }),
    );
    jupilerId = await activate(JUPILER);
    duvelId = await activate(DUVEL);
    halfJupilerId = saleItemSchema.parse(
      await post(`/products/${JUPILER}/sale-items`, {
        name: 'Demi-Jupiler',
        consumedQuantity: 0.5,
        basePriceCents: 80,
      }),
    ).id;
    ticketId = saleItemSchema.parse(
      await post('/stockless-sale-items', { name: 'Entrée', basePriceCents: 400 }),
    ).id;
    evening = eveningSchema.parse(
      await post('/evenings', {
        name: 'Bar du vendredi',
        date: '2026-12-11',
        projectId: project.id,
        cashAccountId: cashRegister.id,
        openingFloatCents: 5000,
        menu: [
          { saleItemId: jupilerId, priceCents: 150 },
          { saleItemId: halfJupilerId, priceCents: 90 },
          { saleItemId: duvelId, priceCents: 300 },
          { saleItemId: ticketId, priceCents: 500 },
        ],
      }),
    );
  });

  afterAll(async () => {
    await clearData();
    await app.close();
  });

  it('records a sale at the evening prices and takes its products out of stock', async () => {
    const response = await confirm([
      { saleItemId: jupilerId, quantity: 2 },
      { saleItemId: halfJupilerId, quantity: 1 },
      { saleItemId: ticketId, quantity: 1 },
    ]);

    expect(response.status).toBe(201);
    expect(saleSchema.parse(response.body)).toMatchObject({
      id: SALE_ID,
      paymentStatus: 'PAID',
      totalCents: 890,
    });
    const sale = await prisma.sale.findUniqueOrThrow({
      where: { id: SALE_ID },
      include: { lines: true },
    });
    expect(sale).toMatchObject({ eveningId: evening.id, bartenderId: DEMO_USER_ID });
    expect(sale.lines.find((line) => line.saleItemId === jupilerId)).toMatchObject({
      quantity: 2,
      unitPriceCents: 150,
    });
    const movements = await prisma.stockMovement.findMany({ orderBy: { quantity: 'asc' } });
    expect(
      movements.map(({ quantity, unitCostCents, ...movement }) => ({
        ...movement,
        quantity: quantity.toNumber(),
        unitCostCents,
      })),
    ).toMatchObject([
      { type: 'SALE', productId: JUPILER, quantity: -2, unitCostCents: null },
      { type: 'SALE', productId: JUPILER, quantity: -0.5, unitCostCents: null },
    ]);
    expect(await stockOf(JUPILER)).toBe(-2.5);
  });

  it('values the movement at the average cost of the moment', async () => {
    await prisma.associationProduct.updateMany({
      where: { productId: JUPILER },
      data: { averageUnitCostCents: '61.1111', currentStock: 24 },
    });

    await confirm([{ saleItemId: jupilerId, quantity: 1 }]);

    const movement = await prisma.stockMovement.findFirstOrThrow();
    expect(movement.unitCostCents?.toString()).toBe('61.1111');
    expect(await stockOf(JUPILER)).toBe(23);
  });

  it('flags in the catalogue the products whose stock became negative', async () => {
    await confirm([{ saleItemId: jupilerId, quantity: 1 }]);

    const products = productListSchema.parse((await request(server()).get('/products')).body);
    expect(products.filter((product) => product.hasNegativeStock).map(({ id }) => id)).toEqual([
      JUPILER,
    ]);
  });

  it('records a sale sent twice at the same time only once', async () => {
    const lines = [{ saleItemId: jupilerId, quantity: 1 }];

    const responses = await Promise.all([confirm(lines), confirm(lines)]);

    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    expect(responses[0]?.body).toEqual(responses[1]?.body);
    expect(await prisma.sale.count()).toBe(1);
    expect(await stockOf(JUPILER)).toBe(-1);
  });

  it('adds up simultaneous sales of the same products', async () => {
    const jupiler = { saleItemId: jupilerId, quantity: 1 };
    const duvel = { saleItemId: duvelId, quantity: 1 };

    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        confirm(index % 2 === 0 ? [jupiler, duvel] : [duvel, jupiler], saleId(index + 1)),
      ),
    );

    expect(responses.every((response) => response.status === 201)).toBe(true);
    expect(await stockOf(JUPILER)).toBe(-8);
    expect(await stockOf(DUVEL)).toBe(-8);
  });

  it('refuses a different order under the identifier of a recorded sale', async () => {
    await confirm([{ saleItemId: jupilerId, quantity: 1 }]);

    expect((await confirm([{ saleItemId: jupilerId, quantity: 2 }])).status).toBe(409);
    expect(await stockOf(JUPILER)).toBe(-1);
  });

  it('refuses a sale in a closed or unknown evening', async () => {
    const lines = [{ saleItemId: jupilerId, quantity: 1 }];
    expect((await confirm(lines, SALE_ID, UNKNOWN_ID)).status).toBe(404);

    await prisma.evening.update({ where: { id: evening.id }, data: { status: 'CLOSED' } });
    expect((await confirm(lines)).status).toBe(404);
    expect(await prisma.sale.count()).toBe(0);
  });

  it('writes nothing when the evening closes just before the sale is recorded', async () => {
    await prisma.evening.update({ where: { id: evening.id }, data: { status: 'CLOSED' } });
    const saleLineId = '51000000-0000-4000-8000-000000000001';

    await expect(
      app.get(SaleRepository).record(
        {
          id: SALE_ID,
          associationId: DEMO_ASSOCIATION_ID,
          eveningId: evening.id,
          bartenderId: DEMO_USER_ID,
          confirmedAt: new Date(),
          paymentStatus: 'PAID',
          lines: [{ id: saleLineId, saleItemId: jupilerId, quantity: 1, unitPriceCents: 150 }],
        },
        [{ saleLineId, productId: JUPILER, quantity: 1 }],
      ),
    ).rejects.toBeInstanceOf(EveningNotFoundError);
    expect(await prisma.sale.count()).toBe(0);
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it('refuses an item that is not on the evening menu', async () => {
    expect((await confirm([{ saleItemId: UNKNOWN_ID, quantity: 1 }])).status).toBe(422);
  });

  it.each([
    ['an empty order', () => []],
    ['a null quantity', () => [{ saleItemId: jupilerId, quantity: 0 }]],
    [
      'an item given twice',
      () => [
        { saleItemId: jupilerId, quantity: 1 },
        { saleItemId: jupilerId, quantity: 1 },
      ],
    ],
  ])('refuses %s', async (_case, lines) => {
    expect((await confirm(lines())).status).toBe(400);
  });
});
