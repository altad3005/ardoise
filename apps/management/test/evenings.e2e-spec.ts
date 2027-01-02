import {
  accountSchema,
  eveningCheckoutSchema,
  eveningListSchema,
  eveningOpeningOptionsSchema,
  eveningSchema,
  projectCategorySchema,
  projectSchema,
  saleItemSchema,
  type CatalogueSaleItem,
  type TreasuryAccount,
  type TreasuryProject,
} from '@ardoise/types';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AssociationContextSource } from '../src/association-context/association-context.source.js';
import { DEMO_ASSOCIATION_ID } from '../src/association-context/demo-association-context.source.js';
import { CashAccountInUseError } from '../src/bar/domain/evening.js';
import { EveningRepository } from '../src/bar/domain/evening.repository.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { clearEvenings } from './clear-evenings.js';

const UNKNOWN_ID = 'f0000000-0000-4000-8000-000000000099';

describe('Evenings', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let project: TreasuryProject;
  let cashRegister: TreasuryAccount;
  let entryTicket: CatalogueSaleItem;
  let brunchTicket: CatalogueSaleItem;

  const server = () => app.getHttpServer();
  const post = async (path: string, body: object): Promise<unknown> =>
    (await request(server()).post(path).send(body)).body;
  const openEvening = (changes: object = {}) =>
    request(server())
      .post('/evenings')
      .send({
        name: 'Bar du vendredi',
        date: '2026-12-11',
        projectId: project.id,
        cashAccountId: cashRegister.id,
        openingFloatCents: 5000,
        menu: [
          { saleItemId: brunchTicket.id, priceCents: 700 },
          { saleItemId: entryTicket.id, priceCents: 0 },
        ],
        ...changes,
      });

  const clearData = async () => {
    await clearEvenings(prisma);
    await prisma.saleItem.deleteMany();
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
    project = projectSchema.parse(
      await post('/projects', { name: 'Soirées hebdo', categoryId: category.id }),
    );
    cashRegister = accountSchema.parse(
      await post('/accounts', { name: 'Caisse du bar', type: 'CASH', openingBalanceCents: 0 }),
    );
    entryTicket = saleItemSchema.parse(
      await post('/stockless-sale-items', { name: 'Entrée soirée', basePriceCents: 500 }),
    );
    brunchTicket = saleItemSchema.parse(
      await post('/stockless-sale-items', { name: 'Ticket brunch', basePriceCents: 600 }),
    );
  });

  afterAll(async () => {
    await clearData();
    await app.close();
  });

  it('opens an evening and lists it among the open ones', async () => {
    const response = await openEvening();

    expect(response.status).toBe(201);
    const evening = eveningSchema.parse(response.body);
    expect(evening).toMatchObject({
      name: 'Bar du vendredi',
      date: '2026-12-11',
      projectId: project.id,
      cashAccountId: cashRegister.id,
      openingFloatCents: 5000,
      status: 'OPEN',
    });
    const open = await request(server()).get('/evenings/open');
    expect(eveningListSchema.parse(open.body)).toEqual([evening]);
  });

  it('stores the evening menu in order without touching the base prices', async () => {
    await openEvening();

    const menu = await prisma.eveningMenuItem.findMany({ orderBy: { position: 'asc' } });
    expect(menu.map(({ saleItemId, priceCents }) => ({ saleItemId, priceCents }))).toEqual([
      { saleItemId: brunchTicket.id, priceCents: 700 },
      { saleItemId: entryTicket.id, priceCents: 0 },
    ]);
    const stored = await prisma.saleItem.findUniqueOrThrow({ where: { id: brunchTicket.id } });
    expect(stored.basePriceCents).toBe(600);
  });

  it('gives the checkout its menu in order with the evening prices', async () => {
    const evening = eveningSchema.parse((await openEvening()).body);

    const response = await request(server()).get(`/evenings/${evening.id}/checkout`);

    expect(response.status).toBe(200);
    expect(eveningCheckoutSchema.parse(response.body)).toEqual({
      ...evening,
      menu: [
        { saleItemId: brunchTicket.id, name: 'Ticket brunch', priceCents: 700 },
        { saleItemId: entryTicket.id, name: 'Entrée soirée', priceCents: 0 },
      ],
    });
  });

  it('has no checkout for a closed evening', async () => {
    const evening = eveningSchema.parse((await openEvening()).body);
    await prisma.evening.update({ where: { id: evening.id }, data: { status: 'CLOSED' } });

    expect((await request(server()).get(`/evenings/${evening.id}/checkout`)).status).toBe(404);
  });

  it.each([UNKNOWN_ID, 'not-an-id'])('has no checkout for the evening %s', async (eveningId) => {
    expect((await request(server()).get(`/evenings/${eveningId}/checkout`)).status).toBe(404);
  });

  it('offers the treasury defaults and flags the cash account in use', async () => {
    await request(server()).put('/treasury-settings').send({
      defaultProjectId: project.id,
      stockProjectId: null,
      defaultCashAccountId: cashRegister.id,
    });
    await openEvening({ projectId: null });

    const response = await request(server()).get('/evenings/opening-options');

    expect(eveningOpeningOptionsSchema.parse(response.body)).toEqual({
      projects: [{ id: project.id, name: project.name }],
      cashAccounts: [{ id: cashRegister.id, name: cashRegister.name, isAvailable: false }],
      defaultProjectId: project.id,
      defaultCashAccountId: cashRegister.id,
    });
  });

  it('refuses a second open evening on the same cash account', async () => {
    await openEvening();

    expect((await openEvening({ name: 'Autre bar' })).status).toBe(409);
    expect(await prisma.evening.count()).toBe(1);
  });

  it('lets the database refuse two evenings opened at the same time on one cash account', async () => {
    const evenings = app.get(EveningRepository);
    const evening = {
      id: 'a1000000-0000-4000-8000-000000000001',
      associationId: DEMO_ASSOCIATION_ID,
      name: 'Bar',
      date: '2026-12-11',
      projectId: project.id,
      cashAccountId: cashRegister.id,
      openingFloatCents: 0,
      openedAt: new Date(),
    };
    await evenings.create({ ...evening, status: 'CLOSED' }, []);
    await evenings.create(
      { ...evening, id: 'a1000000-0000-4000-8000-000000000002', status: 'OPEN' },
      [],
    );

    await expect(
      evenings.create(
        { ...evening, id: 'a1000000-0000-4000-8000-000000000003', status: 'OPEN' },
        [],
      ),
    ).rejects.toBeInstanceOf(CashAccountInUseError);
  });

  it.each([
    ['no project and no default one', { projectId: null }, 422],
    ['an unknown project', { projectId: UNKNOWN_ID }, 404],
    ['an unknown cash account', { cashAccountId: UNKNOWN_ID }, 404],
    ['an unknown sale item', { menu: [{ saleItemId: UNKNOWN_ID, priceCents: 100 }] }, 404],
    ['an empty menu', { menu: [] }, 400],
    ['a negative opening float', { openingFloatCents: -1 }, 400],
    ['an invalid date', { date: '2026-02-30' }, 400],
  ])('refuses %s', async (_case, changes, expectedStatus) => {
    expect((await openEvening(changes)).status).toBe(expectedStatus);
    expect(await prisma.evening.count()).toBe(0);
  });
});

describe('Evenings as a bartender', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AssociationContextSource)
      .useValue({
        resolve: async () => ({ associationId: DEMO_ASSOCIATION_ID, roles: ['BARTENDER'] }),
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('sees the open evenings but cannot open one', async () => {
    const server = app.getHttpServer();

    expect((await request(server).get('/evenings/open')).status).toBe(200);
    expect((await request(server).get(`/evenings/${UNKNOWN_ID}/checkout`)).status).toBe(404);
    expect((await request(server).get('/evenings/opening-options')).status).toBe(403);
    expect((await request(server).post('/evenings').send({})).status).toBe(403);
  });
});
