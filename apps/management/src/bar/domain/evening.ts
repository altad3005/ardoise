import type { EveningStatus } from '@ardoise/types';

export interface Evening {
  id: string;
  associationId: string;
  name: string;
  date: string;
  projectId: string;
  cashAccountId: string;
  openingFloatCents: number;
  status: EveningStatus;
  openedAt: Date;
}

export class DefaultProjectMissingError extends Error {
  constructor() {
    super('No project was chosen and the association has no default project');
  }
}

export class EveningProjectNotFoundError extends Error {
  constructor() {
    super('Project not found');
  }
}

export class EveningCashAccountNotFoundError extends Error {
  constructor() {
    super('Cash account not found');
  }
}

export class CashAccountInUseError extends Error {
  constructor() {
    super('Another open evening already uses this cash account');
  }
}
