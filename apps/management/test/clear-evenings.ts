import type { PrismaService } from '../src/database/prisma.service.js';

export async function clearEvenings(prisma: PrismaService): Promise<void> {
  await prisma.stockMovement.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.evening.deleteMany();
}
