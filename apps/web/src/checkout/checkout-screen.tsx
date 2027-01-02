import type { EveningCheckout } from '@ardoise/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ApiError } from '../api/api-error.ts';
import { confirmSale } from '../api/evenings.ts';
import { eveningCheckoutQueryKey } from '../evenings/evening-query-keys.ts';
import { formatPrice } from '../forms/number-format.ts';
import { Button, buttonBaseClassName, buttonVariantClassNames } from '../ui/button.tsx';
import { classNames } from '../ui/class-names.ts';
import { useMediaQuery } from '../ui/use-media-query.ts';
import { MenuGrid } from './menu-grid.tsx';
import { OrderPanel } from './order-panel.tsx';
import {
  addOne,
  emptyOrder,
  orderItemCount,
  orderTotalCents,
  removeOne,
  toOrderLines,
  type Order,
  type OrderLine,
} from './order.ts';
import { saleErrorMessage } from './sale-error-message.ts';

const openedAtFormat = new Intl.DateTimeFormat('fr-BE', { timeStyle: 'short' });

export function CheckoutScreen({ evening }: { evening: EveningCheckout }) {
  const [order, setOrder] = useState(emptyOrder);
  // Retrying an order keeps its identifier, so that it is never recorded as two sales.
  const [saleId, setSaleId] = useState(() => crypto.randomUUID());
  const [isOrderShown, setIsOrderShown] = useState(false);
  const isWide = useMediaQuery('(min-width: 64rem)');
  const lines = toOrderLines(order, evening.menu);

  const queryClient = useQueryClient();
  const confirmation = useMutation({
    mutationFn: () =>
      confirmSale(evening.id, {
        id: saleId,
        lines: lines.map(({ saleItemId, quantity }) => ({ saleItemId, quantity })),
      }),
    onSuccess: () => {
      startNewOrder();
      setIsOrderShown(false);
    },
    onError: (error) =>
      error instanceof ApiError &&
      queryClient.invalidateQueries({ queryKey: eveningCheckoutQueryKey(evening.id) }),
  });

  const startNewOrder = () => {
    setOrder(emptyOrder);
    setSaleId(crypto.randomUUID());
  };
  const changeOrder = (change: (order: Order) => Order) => {
    confirmation.reset();
    setOrder(change);
  };
  const addItem = (saleItemId: string) => changeOrder((current) => addOne(current, saleItemId));
  const removeItem = (saleItemId: string) =>
    changeOrder((current) => removeOne(current, saleItemId));
  const clearOrder = () => {
    confirmation.reset();
    startNewOrder();
  };

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-4 border-b border-line bg-surface px-4 py-3 lg:px-6">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold">{evening.name}</h1>
          {!confirmation.isSuccess && (
            <p className="text-sm text-ink-muted">
              Ouverte depuis {openedAtFormat.format(new Date(evening.openedAt))}
            </p>
          )}
          <p role="status" className="text-sm font-bold text-success">
            {confirmation.isSuccess &&
              `Vente enregistrée · ${formatPrice(confirmation.data.totalCents)}`}
          </p>
        </div>
        {!isWide && isOrderShown ? (
          <Button variant="secondary" onClick={() => setIsOrderShown(false)}>
            Retour aux articles
          </Button>
        ) : (
          <Link
            to="/"
            className={classNames(buttonBaseClassName, buttonVariantClassNames.secondary)}
          >
            Quitter
          </Link>
        )}
      </header>
      <div className="flex min-h-0 flex-1" inert={confirmation.isPending}>
        {(isWide || !isOrderShown) && (
          <main className="flex min-w-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
              <MenuGrid menu={evening.menu} onAdd={addItem} />
            </div>
            {!isWide && <OrderSummaryButton lines={lines} onClick={() => setIsOrderShown(true)} />}
          </main>
        )}
        {(isWide || isOrderShown) && (
          <div className="flex min-w-0 flex-1 bg-surface lg:max-w-100 lg:border-l lg:border-line">
            <OrderPanel
              lines={lines}
              onAdd={addItem}
              onRemove={removeItem}
              onClear={clearOrder}
              onConfirm={() => confirmation.mutate()}
              isConfirming={confirmation.isPending}
              errorMessage={confirmation.error && saleErrorMessage(confirmation.error)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function OrderSummaryButton({ lines, onClick }: { lines: OrderLine[]; onClick: () => void }) {
  return (
    <div className="border-t border-line p-4">
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-15 w-full touch-manipulation items-center justify-between gap-3 rounded-xl bg-success px-4 text-lg font-bold text-page"
      >
        <span>Voir la commande · {orderItemCount(lines)}</span>
        <span className="font-display text-2xl">{formatPrice(orderTotalCents(lines))}</span>
      </button>
    </div>
  );
}
