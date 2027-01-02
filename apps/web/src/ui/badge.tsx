import type { ReactNode } from 'react';
import { classNames } from './class-names.ts';

type BadgeTone = 'neutral' | 'accent' | 'danger';

const toneClassNames: Record<BadgeTone, string> = {
  neutral: 'bg-surface-raised text-ink-muted',
  accent: 'bg-accent-soft text-accent',
  danger: 'bg-danger-soft text-danger',
};

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={classNames(
        'rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        toneClassNames[tone],
      )}
    >
      {children}
    </span>
  );
}
