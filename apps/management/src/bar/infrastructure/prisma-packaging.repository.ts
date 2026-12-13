import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type { Packaging } from '../domain/packaging.js';
import { PackagingRepository } from '../domain/packaging.repository.js';

@Injectable()
export class PrismaPackagingRepository extends PackagingRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByProduct(associationId: string, productId: string): Promise<Packaging[]> {
    const packagings = await this.prisma.packaging.findMany({
      where: { productId, associationId },
      orderBy: [{ unitCount: 'asc' }, { label: 'asc' }],
    });
    return packagings.map(({ unitCount, ...packaging }) => ({
      ...packaging,
      associationId,
      unitCount: unitCount.toNumber(),
    }));
  }

  async existsWithLabel(associationId: string, productId: string, label: string): Promise<boolean> {
    const count = await this.prisma.packaging.count({
      where: { associationId, productId, label },
    });
    return count > 0;
  }

  async create(packaging: Packaging): Promise<void> {
    await this.prisma.packaging.create({ data: packaging });
  }

  async delete(associationId: string, productId: string, packagingId: string): Promise<boolean> {
    const { count } = await this.prisma.packaging.deleteMany({
      where: { id: packagingId, productId, associationId },
    });
    return count > 0;
  }
}
