export interface EveningFunding {
  projects: { id: string; name: string }[];
  cashAccounts: { id: string; name: string }[];
  defaultProjectId: string | null;
  defaultCashAccountId: string | null;
}

/** Only entry point into the treasury for the other modules. */
export abstract class TreasuryFacade {
  /**
   * Returns what an evening can be attached to: active projects, active cash accounts
   * and the defaults chosen in the settings. Account balances are never exposed.
   *
   * @param associationId association whose treasury is read
   */
  abstract getEveningFunding(associationId: string): Promise<EveningFunding>;
}
