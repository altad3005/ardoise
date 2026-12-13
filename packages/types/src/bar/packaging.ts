import { z } from 'zod';
import { idSchema } from '../common/identifier.js';

export const packagingFormatSchema = z.enum([
  'pack de 4',
  'pack de 6',
  'carton de 6',
  'carton de 12',
  'bac de 12',
  'bac de 24',
  'pack de 24',
]);

export type PackagingFormat = z.infer<typeof packagingFormatSchema>;

export const packagingUnitCounts: Record<PackagingFormat, number> = {
  'pack de 4': 4,
  'pack de 6': 6,
  'carton de 6': 6,
  'carton de 12': 12,
  'bac de 12': 12,
  'bac de 24': 24,
  'pack de 24': 24,
};

export const newPackagingSchema = z.object({
  label: packagingFormatSchema,
});

export type NewPackaging = z.infer<typeof newPackagingSchema>;

export const packagingSchema = z.object({
  id: idSchema,
  label: z.string(),
  unitCount: z.number(),
  isShared: z.boolean(),
});

export type PurchasePackaging = z.infer<typeof packagingSchema>;

export const packagingListSchema = z.array(packagingSchema);
