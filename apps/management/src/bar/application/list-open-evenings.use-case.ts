import { Injectable } from '@nestjs/common';
import type { Evening } from '../domain/evening.js';
import { EveningRepository } from '../domain/evening.repository.js';

@Injectable()
export class ListOpenEvenings {
  constructor(private readonly evenings: EveningRepository) {}

  execute(associationId: string): Promise<Evening[]> {
    return this.evenings.findOpen(associationId);
  }
}
