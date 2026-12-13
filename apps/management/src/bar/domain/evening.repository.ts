import type { EveningMenuItem } from '@ardoise/types';
import type { Evening } from './evening.js';

export abstract class EveningRepository {
  abstract findOpen(associationId: string): Promise<Evening[]>;

  abstract create(evening: Evening, menu: readonly EveningMenuItem[]): Promise<void>;
}
