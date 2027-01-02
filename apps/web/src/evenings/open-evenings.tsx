import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { fetchOpenEvenings } from '../api/evenings.ts';
import { formatPrice } from '../forms/number-format.ts';
import { Alert } from '../ui/alert.tsx';
import { buttonBaseClassName, buttonVariantClassNames } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { classNames } from '../ui/class-names.ts';
import { openEveningsQueryKey } from './evening-query-keys.ts';

const openedAtFormat = new Intl.DateTimeFormat('fr-BE', { dateStyle: 'short', timeStyle: 'short' });

export function OpenEvenings() {
  const evenings = useQuery({ queryKey: openEveningsQueryKey, queryFn: fetchOpenEvenings });

  if (evenings.isPending) {
    return <p className="text-ink-muted">Chargement des soirées…</p>;
  }
  if (evenings.isError) {
    return <Alert>Impossible de charger les soirées, réessayez plus tard</Alert>;
  }

  return (
    <Card>
      {evenings.data.length === 0 ? (
        <p className="px-4 py-3 text-ink-muted">Aucune soirée ouverte</p>
      ) : (
        <ul aria-label="Soirées ouvertes" className="divide-y divide-line">
          {evenings.data.map((evening) => (
            <li key={evening.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="size-3 shrink-0 rounded-full bg-success" aria-hidden="true" />
              <div className="min-w-0 flex-1 basis-40">
                <p className="font-semibold break-words">{evening.name}</p>
                <p className="text-sm text-ink-muted">
                  Ouverte le {openedAtFormat.format(new Date(evening.openedAt))} · fond de caisse{' '}
                  {formatPrice(evening.openingFloatCents)}
                </p>
              </div>
              <Link
                to="/soirees/$eveningId/caisse"
                params={{ eveningId: evening.id }}
                aria-label={`Ouvrir la caisse de ${evening.name}`}
                className={classNames(buttonBaseClassName, buttonVariantClassNames.secondary)}
              >
                Ouvrir la caisse
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
