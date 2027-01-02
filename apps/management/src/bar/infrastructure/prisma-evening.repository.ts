import { Injectable } from '@nestjs/common';
import type { EveningMenuItem } from '@ardoise/types';
import { PrismaService } from '../../database/prisma.service.js';
import { rethrowUniqueViolation } from '../../database/unique-violation.js';
import { CashAccountInUseError, type Evening, type EveningWithMenu } from '../domain/evening.js';
import { EveningRepository } from '../domain/evening.repository.js';

@Injectable()
export class PrismaEveningRepository extends EveningRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findOpen(associationId: string): Promise<Evening[]> {
    const evenings = await this.prisma.evening.findMany({
      where: { associationId, status: 'OPEN' },
      orderBy: { openedAt: 'asc' },
    });
    return evenings.map((evening) => ({ ...evening, date: toIsoDate(evening.date) }));
  }

  async findOpenWithMenu(
    associationId: string,
    eveningId: string,
  ): Promise<EveningWithMenu | null> {
    const found = await this.prisma.evening.findFirst({
      where: { id: eveningId, associationId, status: 'OPEN' },
      include: {
        menuItems: {
          orderBy: { position: 'asc' },
          include: { saleItem: { select: { name: true } } },
        },
      },
    });
    if (!found) {
      return null;
    }
    const { menuItems, ...evening } = found;
    return {
      ...evening,
      date: toIsoDate(evening.date),
      menu: menuItems.map(({ saleItemId, priceCents, saleItem }) => ({
        saleItemId,
        priceCents,
        name: saleItem.name,
      })),
    };
  }

  async create(evening: Evening, menu: readonly EveningMenuItem[]): Promise<void> {
    await rethrowUniqueViolation(
      this.prisma.evening.create({
        data: {
          ...evening,
          date: new Date(evening.date),
          menuItems: { create: menu.map((item, position) => ({ ...item, position })) },
        },
      }),
      () => new CashAccountInUseError(),
    );
  }
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
