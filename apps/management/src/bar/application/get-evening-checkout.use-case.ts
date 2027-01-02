import { Injectable } from '@nestjs/common';
import { EveningNotFoundError, type EveningWithMenu } from '../domain/evening.js';
import { EveningRepository } from '../domain/evening.repository.js';

@Injectable()
export class GetEveningCheckout {
  constructor(private readonly evenings: EveningRepository) {}

  async execute(associationId: string, eveningId: string): Promise<EveningWithMenu> {
    const evening = await this.evenings.findOpenWithMenu(associationId, eveningId);
    if (!evening) {
      throw new EveningNotFoundError();
    }
    return evening;
  }
}
