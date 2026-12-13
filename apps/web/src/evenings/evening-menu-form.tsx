import type { EveningMenuItem } from '@ardoise/types';
import { useQuery } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { fetchSaleItems } from '../api/sale-items.ts';
import { allSaleItemsQueryKey } from '../catalogue/sale-item-query-keys.ts';
import { formatPrice } from '../forms/number-format.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { classNames } from '../ui/class-names.ts';
import { fieldControlClassName } from '../ui/field.tsx';
import { SearchCombobox } from '../ui/search-combobox.tsx';
import {
  isPriceChanged,
  isPriceValid,
  toEveningMenuItem,
  toMenuLine,
  withBasePrice,
  type EveningMenuLine,
} from './evening-menu-line.ts';

interface EveningMenuFormProps {
  lines: EveningMenuLine[];
  isPending: boolean;
  hasFailed: boolean;
  onChange: (lines: EveningMenuLine[]) => void;
  onBack: () => void;
  onSubmit: (menu: EveningMenuItem[]) => void;
}

export function EveningMenuForm({
  lines,
  isPending,
  hasFailed,
  onChange,
  onBack,
  onSubmit,
}: EveningMenuFormProps) {
  const [isSubmitted, setIsSubmitted] = useState(false);
  const saleItems = useQuery({ queryKey: allSaleItemsQueryKey, queryFn: fetchSaleItems });
  const lineIds = new Set(lines.map((line) => line.saleItemId));
  const addableItems = (saleItems.data ?? []).filter(
    (saleItem) => saleItem.isActive && !lineIds.has(saleItem.id),
  );

  const addItem = (saleItemId: string) => {
    const saleItem = addableItems.find((candidate) => candidate.id === saleItemId);
    if (saleItem) {
      onChange([...lines, toMenuLine(saleItem)]);
    }
  };

  const changePrice = (saleItemId: string, price: string) =>
    onChange(lines.map((line) => (line.saleItemId === saleItemId ? { ...line, price } : line)));

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitted(true);
    if (lines.length > 0 && lines.every(isPriceValid)) {
      onSubmit(lines.map(toEveningMenuItem));
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="grid max-w-3xl gap-4">
      <SearchCombobox
        id="evening-new-item"
        label="Ajouter un article"
        placeholder="Rechercher un article…"
        options={addableItems.map((saleItem) => ({
          id: saleItem.id,
          label: saleItem.name,
          detail:
            saleItem.basePriceCents === null
              ? 'prix à fixer'
              : formatPrice(saleItem.basePriceCents),
        }))}
        onSelect={addItem}
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="font-semibold">Carte de la soirée ({lines.length})</h2>
          <Button variant="secondary" onClick={() => onChange(lines.map(withBasePrice))}>
            Reprendre les prix de base
          </Button>
        </div>
        {lines.length === 0 ? (
          <p className="px-4 py-3 text-ink-muted">Aucun article sur la carte</p>
        ) : (
          <ul aria-label="Carte de la soirée" className="divide-y divide-line">
            {lines.map((line) => (
              <MenuPriceLine
                key={line.saleItemId}
                line={line}
                isErrorShown={isSubmitted && !isPriceValid(line)}
                onPriceChange={(price) => changePrice(line.saleItemId, price)}
                onRemove={() =>
                  onChange(lines.filter((candidate) => candidate.saleItemId !== line.saleItemId))
                }
              />
            ))}
          </ul>
        )}
      </Card>
      {isSubmitted && lines.length === 0 && <Alert>Ajoutez au moins un article à la carte</Alert>}
      {hasFailed && <Alert>Une erreur est survenue, réessayez plus tard</Alert>}
      <p className="text-sm text-ink-muted">
        Les prix fixés ici valent pour cette soirée : les prix de base ne changent pas.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={isPending} onClick={onBack}>
          Retour
        </Button>
        <Button type="submit" isPending={isPending}>
          Confirmer et ouvrir la caisse
        </Button>
      </div>
    </form>
  );
}

interface MenuPriceLineProps {
  line: EveningMenuLine;
  isErrorShown: boolean;
  onPriceChange: (price: string) => void;
  onRemove: () => void;
}

function MenuPriceLine({ line, isErrorShown, onPriceChange, onRemove }: MenuPriceLineProps) {
  const errorId = `evening-price-error-${line.saleItemId}`;
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1 basis-24">
        <p className="font-semibold break-words">{line.name}</p>
        <p className="text-sm text-ink-muted">
          {line.basePriceCents === null
            ? 'pas de prix de base'
            : `base ${formatPrice(line.basePriceCents)}`}
        </p>
        {isErrorShown && (
          <p id={errorId} className="text-sm text-danger">
            Indiquez un prix, par exemple 2,50
          </p>
        )}
      </div>
      <div className="w-24">
        <input
          className={classNames(
            fieldControlClassName,
            'text-right font-semibold data-changed:border-accent data-changed:bg-accent-soft',
          )}
          data-changed={isPriceChanged(line) || undefined}
          aria-label={`Prix de ${line.name} ce soir (€)`}
          aria-invalid={isErrorShown}
          aria-describedby={isErrorShown ? errorId : undefined}
          inputMode="decimal"
          value={line.price}
          onChange={(event) => onPriceChange(event.target.value)}
        />
      </div>
      <Button variant="ghost" aria-label={`Retirer ${line.name} de la soirée`} onClick={onRemove}>
        Retirer
      </Button>
    </li>
  );
}
