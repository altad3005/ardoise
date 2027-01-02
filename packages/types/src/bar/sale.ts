import { z } from 'zod';
import { idSchema } from '../common/identifier.js';

export const paymentStatusSchema = z.enum(['PAID', 'TAB']);

export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const newSaleSchema = z.object({
  id: idSchema,
  lines: z
    .array(z.object({ saleItemId: idSchema, quantity: z.int().min(1).max(999) }))
    .min(1)
    .refine(
      (lines) => new Set(lines.map((line) => line.saleItemId)).size === lines.length,
      'A sale item appears only once in a sale',
    ),
});

export type NewSale = z.infer<typeof newSaleSchema>;

export const saleSchema = z.object({
  id: idSchema,
  confirmedAt: z.iso.datetime(),
  paymentStatus: paymentStatusSchema,
  totalCents: z.int(),
});

export type BarSale = z.infer<typeof saleSchema>;
