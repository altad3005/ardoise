import type { CatalogueSaleItem, EveningMenuItem, EveningOpeningOptions } from '@ardoise/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError } from '../api/api-error.ts';
import { openEvening } from '../api/evenings.ts';
import { PageHeader } from '../ui/page-header.tsx';
import { defaultEveningName, toLocalIsoDate } from './evening-defaults.ts';
import {
  EveningDetailsForm,
  type EveningDetails,
  type EveningDetailsInput,
} from './evening-details-form.tsx';
import { EveningMenuForm } from './evening-menu-form.tsx';
import { toMenuLine } from './evening-menu-line.ts';
import { eveningsQueryKey } from './evening-query-keys.ts';

interface OpeningWizardProps {
  options: EveningOpeningOptions;
  defaultMenu: CatalogueSaleItem[];
  onOpened: () => void;
}

export function OpeningWizard({ options, defaultMenu, onOpened }: OpeningWizardProps) {
  const [detailsInput, setDetailsInput] = useState(() => initialDetails(options));
  const [details, setDetails] = useState<EveningDetails | null>(null);
  const [menuLines, setMenuLines] = useState(() => defaultMenu.map(toMenuLine));
  const queryClient = useQueryClient();
  const opening = useMutation({
    mutationFn: openEvening,
    onSuccess: onOpened,
    onError: (error) => {
      if (isCashAccountTaken(error)) {
        setDetails(null);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: eveningsQueryKey }),
  });

  if (!details) {
    return (
      <>
        <PageHeader title="Ouvrir une soirée" subtitle="Étape 1 sur 2 — la soirée et sa caisse" />
        <EveningDetailsForm
          options={options}
          input={detailsInput}
          isCashAccountTaken={isCashAccountTaken(opening.error)}
          onChange={(changes) => {
            opening.reset();
            setDetailsInput((current) => ({ ...current, ...changes }));
          }}
          onSubmit={setDetails}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Ouvrir une soirée"
        subtitle="Étape 2 sur 2 — la carte et les prix. Tout est prérempli : confirmer suffit."
      />
      <EveningMenuForm
        lines={menuLines}
        isPending={opening.isPending}
        hasFailed={opening.isError}
        onChange={setMenuLines}
        onBack={() => {
          opening.reset();
          setDetails(null);
        }}
        onSubmit={(menu: EveningMenuItem[]) => opening.mutate({ ...details, menu })}
      />
    </>
  );
}

function initialDetails(options: EveningOpeningOptions): EveningDetailsInput {
  const now = new Date();
  const defaultCashAccount = options.cashAccounts.find(
    (account) => account.id === options.defaultCashAccountId && account.isAvailable,
  );
  return {
    name: defaultEveningName(now),
    date: toLocalIsoDate(now),
    projectId: options.defaultProjectId ?? '',
    cashAccountId: defaultCashAccount?.id ?? '',
    openingFloat: '',
  };
}

function isCashAccountTaken(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 409;
}
