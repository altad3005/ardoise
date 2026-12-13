import { useQuery } from '@tanstack/react-query';
import { fetchEveningOpeningOptions } from '../api/evenings.ts';
import { fetchMenu } from '../api/sale-items.ts';
import { menuQueryKey } from '../catalogue/sale-item-query-keys.ts';
import { Alert } from '../ui/alert.tsx';
import { openingOptionsQueryKey } from './evening-query-keys.ts';
import { OpeningWizard } from './opening-wizard.tsx';

export function OpeningPage({ onOpened }: { onOpened: () => void }) {
  const options = useQuery({
    queryKey: openingOptionsQueryKey,
    queryFn: fetchEveningOpeningOptions,
  });
  const menu = useQuery({ queryKey: menuQueryKey, queryFn: fetchMenu });

  if (options.isError || menu.isError) {
    return <Alert>Impossible de préparer la soirée, réessayez plus tard</Alert>;
  }
  // The wizard copies these values into its own state once: it must not start from a stale cache.
  const isFresh = options.isFetchedAfterMount && menu.isFetchedAfterMount;
  if (options.isPending || menu.isPending || !isFresh) {
    return <p className="text-ink-muted">Préparation de la soirée…</p>;
  }
  return <OpeningWizard options={options.data} defaultMenu={menu.data} onOpened={onOpened} />;
}
