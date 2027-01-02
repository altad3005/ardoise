import { z } from 'zod';
import { idSchema } from '../common/identifier.js';
import { amountInCentsSchema } from '../common/money.js';
import { salePriceCentsSchema } from './sale-item.js';

export const eveningStatusSchema = z.enum(['OPEN', 'CLOSED']);

export type EveningStatus = z.infer<typeof eveningStatusSchema>;

export const eveningMenuItemSchema = z.object({
  saleItemId: idSchema,
  priceCents: salePriceCentsSchema,
});

export type EveningMenuItem = z.infer<typeof eveningMenuItemSchema>;

export const newEveningSchema = z.object({
  name: z.string().trim().min(1).max(60),
  date: z.iso.date(),
  projectId: idSchema.nullable(),
  cashAccountId: idSchema,
  openingFloatCents: amountInCentsSchema.min(0).max(1_000_000),
  menu: z
    .array(eveningMenuItemSchema)
    .min(1)
    .refine(
      (items) => new Set(items.map((item) => item.saleItemId)).size === items.length,
      'A sale item appears only once on the menu',
    ),
});

export type NewEvening = z.infer<typeof newEveningSchema>;

export const eveningSchema = z.object({
  id: idSchema,
  name: z.string(),
  date: z.iso.date(),
  projectId: idSchema,
  cashAccountId: idSchema,
  openingFloatCents: z.int(),
  status: eveningStatusSchema,
  openedAt: z.iso.datetime(),
});

export type BarEvening = z.infer<typeof eveningSchema>;

export const eveningListSchema = z.array(eveningSchema);

export const checkoutItemSchema = eveningMenuItemSchema.extend({ name: z.string() });

export type CheckoutItem = z.infer<typeof checkoutItemSchema>;

export const eveningCheckoutSchema = eveningSchema.extend({ menu: z.array(checkoutItemSchema) });

export type EveningCheckout = z.infer<typeof eveningCheckoutSchema>;

export const eveningOpeningOptionsSchema = z.object({
  projects: z.array(z.object({ id: idSchema, name: z.string() })),
  cashAccounts: z.array(z.object({ id: idSchema, name: z.string(), isAvailable: z.boolean() })),
  defaultProjectId: idSchema.nullable(),
  defaultCashAccountId: idSchema.nullable(),
});

export type EveningOpeningOptions = z.infer<typeof eveningOpeningOptionsSchema>;
