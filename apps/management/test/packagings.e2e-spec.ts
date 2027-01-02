import { packagingListSchema, packagingSchema } from '@ardoise/types';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AssociationContextSource } from '../src/association-context/association-context.source.js';
import { DEMO_ASSOCIATION_ID } from '../src/association-context/demo-association-context.source.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { clearEvenings } from './clear-evenings.js';

const JUPILER = 'c0000000-0000-4000-8000-000000000001';
const JUPILER_DEFAULT_CRATE = 'd0000000-0000-4000-8000-000000000001';
const JUPILER_KEG = 'c0000000-0000-4000-8000-000000000008';
const UNKNOWN_PRODUCT = 'c0000000-0000-4000-8000-000000000099';

const packagingsUrl = (productId: string) => `/products/${productId}/packagings`;

describe('Purchase packagings', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const list = (productId: string) => request(app.getHttpServer()).get(packagingsUrl(productId));
  const create = (productId: string, newPackaging: object) =>
    request(app.getHttpServer()).post(packagingsUrl(productId)).send(newPackaging);
  const activate = (productId: string) =>
    request(app.getHttpServer()).put(`/products/${productId}/activation`);
  const deactivate = (productId: string) =>
    request(app.getHttpServer()).delete(`/products/${productId}/activation`);
  const listLabels = async (productId: string) =>
    packagingListSchema.parse((await list(productId)).body).map((packaging) => packaging.label);
  const remove = (productId: string, packagingId: string) =>
    request(app.getHttpServer()).delete(`${packagingsUrl(productId)}/${packagingId}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearEvenings(prisma);
    await prisma.saleItem.deleteMany();
    await prisma.associationProduct.deleteMany();
    await prisma.packaging.deleteMany({ where: { associationId: { not: null } } });
    await activate(JUPILER);
  });

  afterAll(async () => {
    await app.close();
  });

  it('gives an activated product its own copy of the default packaging', async () => {
    const response = await list(JUPILER);

    expect(response.status).toBe(200);
    const [crate, ...others] = packagingListSchema.parse(response.body);
    expect(crate).toEqual({ id: crate?.id, label: 'bac de 24', unitCount: 24 });
    expect(crate?.id).not.toBe(JUPILER_DEFAULT_CRATE);
    expect(others).toEqual([]);
  });

  it('does not bring a deleted packaging back when the product is reactivated', async () => {
    const [crate] = packagingListSchema.parse((await list(JUPILER)).body);
    await remove(JUPILER, crate?.id ?? '');
    await deactivate(JUPILER);

    await activate(JUPILER);

    expect(await listLabels(JUPILER)).toEqual([]);
  });

  it('copies the default packaging once under concurrent activations', async () => {
    await prisma.associationProduct.deleteMany();
    await prisma.packaging.deleteMany({ where: { associationId: { not: null } } });

    await Promise.all([activate(JUPILER), activate(JUPILER)]);

    expect(await listLabels(JUPILER)).toEqual(['bac de 24']);
  });

  it('keeps a packaging chosen before the product was activated', async () => {
    await prisma.associationProduct.deleteMany();

    expect((await activate(JUPILER)).status).toBe(204);

    expect(await listLabels(JUPILER)).toEqual(['bac de 24']);
  });

  it('lists no packaging for a keg, bought by the unit', async () => {
    await activate(JUPILER_KEG);

    expect(await listLabels(JUPILER_KEG)).toEqual([]);
  });

  it('creates a packaging, listed smallest first', async () => {
    const response = await create(JUPILER, { label: 'bac de 12' });

    expect(response.status).toBe(201);
    const created = packagingSchema.parse(response.body);
    expect(created).toEqual({
      id: created.id,
      label: 'bac de 12',
      unitCount: 12,
    });
    expect(await listLabels(JUPILER)).toEqual(['bac de 12', 'bac de 24']);
    const stored = await prisma.packaging.findUniqueOrThrow({ where: { id: created.id } });
    expect(stored.associationId).toBe(DEMO_ASSOCIATION_ID);
  });

  it('ignores a unit count sent by the client', async () => {
    const response = await create(JUPILER, { label: 'bac de 12', unitCount: 999 });

    expect(response.status).toBe(201);
    expect(packagingSchema.parse(response.body).unitCount).toBe(12);
  });

  it('answers 409 to a format the product already has', async () => {
    const response = await create(JUPILER, { label: 'bac de 24' });

    expect(response.status).toBe(409);
    expect(await listLabels(JUPILER)).toEqual(['bac de 24']);
  });

  it('answers 400 to a packaging outside the known formats', async () => {
    expect((await create(JUPILER, { label: 'pack de 7', unitCount: 7 })).status).toBe(400);
    expect((await create(JUPILER, {})).status).toBe(400);
  });

  it('answers 404 to an unknown product', async () => {
    expect((await list(UNKNOWN_PRODUCT)).status).toBe(404);
    expect((await create(UNKNOWN_PRODUCT, { label: 'pack de 6' })).status).toBe(404);
  });

  it('deletes the copy of the default packaging, not the default itself', async () => {
    const [crate] = packagingListSchema.parse((await list(JUPILER)).body);

    expect((await remove(JUPILER, crate?.id ?? '')).status).toBe(204);

    expect(await listLabels(JUPILER)).toEqual([]);
    expect(await prisma.packaging.count({ where: { id: JUPILER_DEFAULT_CRATE } })).toBe(1);
  });

  it('answers 404 to the deletion of a default packaging', async () => {
    expect((await remove(JUPILER, JUPILER_DEFAULT_CRATE)).status).toBe(404);
    expect(await prisma.packaging.count({ where: { id: JUPILER_DEFAULT_CRATE } })).toBe(1);
  });

  it('answers 404 to a malformed packaging id', async () => {
    expect((await remove(JUPILER, 'not-a-uuid')).status).toBe(404);
  });
});

describe('Purchase packagings for a viewer', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AssociationContextSource)
      .useValue({
        resolve: async () => ({ associationId: DEMO_ASSOCIATION_ID, roles: ['VIEWER'] }),
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lets a viewer list packagings', async () => {
    expect((await request(app.getHttpServer()).get(packagingsUrl(JUPILER))).status).toBe(200);
  });

  it('forbids a viewer to create a packaging', async () => {
    const response = await request(app.getHttpServer())
      .post(packagingsUrl(JUPILER))
      .send({ label: 'bac de 12' });

    expect(response.status).toBe(403);
  });

  it('forbids a viewer to delete a packaging', async () => {
    const response = await request(app.getHttpServer()).delete(
      `${packagingsUrl(JUPILER)}/${JUPILER_DEFAULT_CRATE}`,
    );

    expect(response.status).toBe(403);
  });
});
