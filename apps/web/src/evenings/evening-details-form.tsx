import { newEveningSchema, type EveningOpeningOptions, type NewEvening } from '@ardoise/types';
import { useState, type SubmitEvent } from 'react';
import { toFieldErrors } from '../forms/field-errors.ts';
import { parsePriceInCents } from '../forms/number-input.ts';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { SelectField } from '../ui/select-field.tsx';
import { TextField } from '../ui/text-field.tsx';

export type EveningDetails = Omit<NewEvening, 'menu'>;

export interface EveningDetailsInput {
  name: string;
  date: string;
  projectId: string;
  cashAccountId: string;
  openingFloat: string;
}

type Field = keyof EveningDetails;

const detailsSchema = newEveningSchema.omit({ menu: true });

const fieldErrorMessages: Record<Field, string> = {
  name: 'Le nom doit faire entre 1 et 60 caractères',
  date: 'Indiquez une date',
  projectId: 'Choisissez un projet',
  cashAccountId: 'Choisissez un compte caisse',
  openingFloatCents: 'Indiquez un montant, par exemple 50,00',
};
const cashAccountTakenMessage = 'Une autre soirée vient d’être ouverte sur cette caisse';

interface EveningDetailsFormProps {
  options: EveningOpeningOptions;
  input: EveningDetailsInput;
  isCashAccountTaken: boolean;
  onChange: (changes: Partial<EveningDetailsInput>) => void;
  onSubmit: (details: EveningDetails) => void;
}

export function EveningDetailsForm({
  options,
  input,
  isCashAccountTaken,
  onChange,
  onSubmit,
}: EveningDetailsFormProps) {
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({});
  const hasUsedCashAccount = options.cashAccounts.some((account) => !account.isAvailable);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = detailsSchema.safeParse({
      name: input.name,
      date: input.date,
      projectId: input.projectId,
      cashAccountId: input.cashAccountId,
      openingFloatCents: parsePriceInCents(input.openingFloat),
    });
    if (!result.success) {
      setFieldErrors(toFieldErrors(result.error.issues, fieldErrorMessages));
      return;
    }
    onSubmit(result.data);
  };

  return (
    <Card className="max-w-3xl p-4">
      {(options.projects.length === 0 || options.cashAccounts.length === 0) && (
        <p className="mb-4 text-ink-muted">
          Créez d’abord vos projets et votre compte caisse dans les pages Projets et Comptes.
        </p>
      )}
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="eveningName"
            label="Nom de la soirée"
            value={input.name}
            onChange={(event) => onChange({ name: event.target.value })}
            error={fieldErrors.name}
          />
          <TextField
            id="eveningDate"
            label="Date"
            type="date"
            value={input.date}
            onChange={(event) => onChange({ date: event.target.value })}
            error={fieldErrors.date}
          />
        </div>
        <SelectField
          id="eveningProject"
          label="Projet"
          value={input.projectId}
          onChange={(event) => onChange({ projectId: event.target.value })}
          error={fieldErrors.projectId}
        >
          <option value="">Choisir un projet</option>
          {options.projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.id === options.defaultProjectId
                ? `${project.name} (par défaut)`
                : project.name}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            id="eveningCashAccount"
            label="Compte caisse"
            hint={
              hasUsedCashAccount
                ? 'Deux soirées ouvertes ne peuvent pas partager la même caisse.'
                : 'Il recevra les espèces de la soirée.'
            }
            value={input.cashAccountId}
            onChange={(event) => onChange({ cashAccountId: event.target.value })}
            error={isCashAccountTaken ? cashAccountTakenMessage : fieldErrors.cashAccountId}
          >
            <option value="">Choisir une caisse</option>
            {options.cashAccounts.map((account) => (
              <option key={account.id} value={account.id} disabled={!account.isAvailable}>
                {account.isAvailable ? account.name : `${account.name} — déjà utilisée`}
              </option>
            ))}
          </SelectField>
          <TextField
            id="eveningOpeningFloat"
            label="Fond de caisse (€)"
            inputMode="decimal"
            placeholder="50,00"
            hint="Les espèces présentes dans la caisse à l’ouverture."
            value={input.openingFloat}
            onChange={(event) => onChange({ openingFloat: event.target.value })}
            error={fieldErrors.openingFloatCents}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit">Continuer vers la carte</Button>
        </div>
      </form>
    </Card>
  );
}
