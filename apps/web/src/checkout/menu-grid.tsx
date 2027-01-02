import type { CheckoutItem } from '@ardoise/types';
import { formatPrice } from '../forms/number-format.ts';

interface MenuGridProps {
  menu: CheckoutItem[];
  onAdd: (saleItemId: string) => void;
}

export function MenuGrid({ menu, onAdd }: MenuGridProps) {
  return (
    <ul
      aria-label="Articles de la soirée"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
    >
      {menu.map((item) => (
        <li key={item.saleItemId}>
          <button
            type="button"
            onClick={() => onAdd(item.saleItemId)}
            className="flex h-full min-h-24 w-full touch-manipulation flex-col justify-between gap-3 rounded-xl border border-line bg-surface-raised p-3.5 text-left hover:border-field active:border-accent"
          >
            <span className="w-full text-lg font-semibold break-words">{item.name}</span>
            <span className="text-xl font-bold text-accent">{formatPrice(item.priceCents)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
