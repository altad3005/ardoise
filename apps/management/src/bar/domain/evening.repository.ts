import type { EveningMenuItem } from '@ardoise/types';
import type { Evening, EveningWithMenu } from './evening.js';

export abstract class EveningRepository {
  abstract findOpen(associationId: string): Promise<Evening[]>;

  abstract findOpenWithMenu(
    associationId: string,
    eveningId: string,
  ): Promise<EveningWithMenu | null>;

  abstract create(evening: Evening, menu: readonly EveningMenuItem[]): Promise<void>;
}
