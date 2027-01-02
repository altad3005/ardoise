import { Minus, Plus } from 'lucide-react';
import { formatPrice } from '../forms/number-format.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { orderTotalCents, type OrderLine } from './order.ts';

interface OrderPanelProps {
  lines: OrderLine[];
  onAdd: (saleItemId: string) => void;
  onRemove: (saleItemId: string) => void;
  onClear: () => void;
  onConfirm: () => void;
  isConfirming: boolean;
  errorMessage: string | null;
}

export function OrderPanel({
  lines,
  onAdd,
  onRemove,
  onClear,
  onConfirm,
  isConfirming,
  errorMessage,
}: OrderPanelProps) {
  return (
    <section aria-labelledby="order-title" className="flex min-h-0 flex-1 flex-col">
      <h2
        id="order-title"
        className="px-4 pt-5 pb-2 text-sm font-bold tracking-wider text-ink-muted uppercase lg:px-6"
      >
        Commande en cours
      </h2>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 lg:px-6">
        {lines.length === 0 ? (
          <p className="py-3 text-ink-muted">Touchez un article pour l’ajouter</p>
        ) : (
          <ul aria-label="Articles commandés" className="divide-y divide-line">
            {lines.map((line) => (
              <OrderLineRow
                key={line.saleItemId}
                line={line}
                onAdd={() => onAdd(line.saleItemId)}
                onRemove={() => onRemove(line.saleItemId)}
              />
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3 border-t border-line px-4 py-4 lg:px-6">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-ink-muted">Total</span>
          <output aria-label="Total de la commande" className="font-display text-4xl font-bold">
            {formatPrice(orderTotalCents(lines))}
          </output>
        </p>
        {errorMessage && <Alert>{errorMessage}</Alert>}
        <button
          type="button"
          disabled={lines.length === 0 || isConfirming}
          aria-busy={isConfirming || undefined}
          onClick={onConfirm}
          className="min-h-15 touch-manipulation rounded-xl bg-success px-4 text-lg font-bold text-page disabled:opacity-60"
        >
          Encaisser
        </button>
        <Button variant="ghost" disabled={lines.length === 0} onClick={onClear}>
          Vider la commande
        </Button>
      </div>
    </section>
  );
}

interface OrderLineRowProps {
  line: OrderLine;
  onAdd: () => void;
  onRemove: () => void;
}

function OrderLineRow({ line, onAdd, onRemove }: OrderLineRowProps) {
  return (
    <li className="flex items-center gap-2 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">{line.name}</p>
        <p className="text-sm text-ink-muted">{formatPrice(line.priceCents)} l’unité</p>
      </div>
      <Button
        variant="secondary"
        className="w-11 shrink-0 touch-manipulation px-0"
        aria-label={`Diminuer la quantité de ${line.name}`}
        onClick={onRemove}
      >
        <Minus aria-hidden="true" className="size-4" />
      </Button>
      <span className="min-w-6 text-center font-bold text-accent">{line.quantity}</span>
      <Button
        variant="secondary"
        className="w-11 shrink-0 touch-manipulation px-0"
        aria-label={`Augmenter la quantité de ${line.name}`}
        onClick={onAdd}
      >
        <Plus aria-hidden="true" className="size-4" />
      </Button>
      <span className="min-w-16 text-right font-bold">{formatPrice(line.totalCents)}</span>
    </li>
  );
}
