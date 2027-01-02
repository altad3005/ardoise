import type { BarEvening } from '@ardoise/types';
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithRouter, stubFetch } from '../test-utils.tsx';
import { OpenEvenings } from './open-evenings.tsx';

const evening: BarEvening = {
  id: 'a1000000-0000-4000-8000-000000000001',
  name: 'Bar du vendredi',
  date: '2026-12-11',
  projectId: 'f2000000-0000-4000-8000-000000000001',
  cashAccountId: 'd0000000-0000-4000-8000-000000000001',
  openingFloatCents: 5000,
  status: 'OPEN',
  openedAt: '2026-12-11T19:14:00.000Z',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OpenEvenings', () => {
  it('lists the open evenings with their cash float', async () => {
    stubFetch(() => jsonResponse([evening]));
    renderWithRouter(<OpenEvenings />);

    const list = await screen.findByRole('list', { name: 'Soirées ouvertes' });
    expect(within(list).getByText('Bar du vendredi')).toBeInTheDocument();
    expect(within(list).getByText(/fond de caisse 50,00/)).toBeInTheDocument();
    expect(
      within(list).getByRole('link', { name: 'Ouvrir la caisse de Bar du vendredi' }),
    ).toHaveAttribute('href', `/soirees/${evening.id}/caisse`);
  });

  it('says when no evening is open', async () => {
    stubFetch(() => jsonResponse([]));
    renderWithRouter(<OpenEvenings />);

    expect(await screen.findByText('Aucune soirée ouverte')).toBeInTheDocument();
  });

  it('shows an error when the evenings cannot be loaded', async () => {
    stubFetch(() => jsonResponse({}, 500));
    renderWithRouter(<OpenEvenings />);

    expect(await screen.findByText(/Impossible de charger les soirées/)).toBeInTheDocument();
  });
});
