import type { EveningCheckout } from '@ardoise/types';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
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
  type OrderLine,
} from './order.ts';

const openedAtFormat = new Intl.DateTimeFormat('fr-BE', { timeStyle: 'short' });

export function CheckoutScreen({ evening }: { evening: EveningCheckout }) {
  const [order, setOrder] = useState(emptyOrder);
  const [isOrderShown, setIsOrderShown] = useState(false);
  const isWide = useMediaQuery('(min-width: 64rem)');
  const lines = toOrderLines(order, evening.menu);

  const addItem = (saleItemId: string) => setOrder((current) => addOne(current, saleItemId));
  const removeItem = (saleItemId: string) => setOrder((current) => removeOne(current, saleItemId));

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-4 border-b border-line bg-surface px-4 py-3 lg:px-6">
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold">{evening.name}</h1>
          <p className="text-sm text-ink-muted">
            Ouverte depuis {openedAtFormat.format(new Date(evening.openedAt))}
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
      <div className="flex min-h-0 flex-1">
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
              onClear={() => setOrder(emptyOrder)}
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
