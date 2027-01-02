import type { EveningCheckout } from '@ardoise/types';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithRouter, stubFetch } from '../test-utils.tsx';
import { CheckoutPage } from './checkout-page.tsx';

const evening: EveningCheckout = {
  id: 'a1000000-0000-4000-8000-000000000001',
  name: 'Bar du vendredi',
  date: '2026-12-11',
  projectId: 'f2000000-0000-4000-8000-000000000001',
  cashAccountId: 'd0000000-0000-4000-8000-000000000001',
  openingFloatCents: 5000,
  status: 'OPEN',
  openedAt: '2026-12-11T19:14:00.000Z',
  menu: [
    {
      saleItemId: 'e0000000-0000-4000-8000-000000000001',
      name: 'Jupiler 25 cl',
      priceCents: 150,
    },
    { saleItemId: 'e0000000-0000-4000-8000-000000000002', name: 'Pécheresse', priceCents: 250 },
  ],
};

function renderCheckout({ isWide }: { isWide: boolean }) {
  vi.stubGlobal('matchMedia', () => ({
    matches: isWide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const fetchMock = stubFetch(() => jsonResponse(evening));
  renderWithRouter(<CheckoutPage eveningId={evening.id} />);
  return fetchMock;
}

const total = () => screen.getByRole('status', { name: 'Total de la commande' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CheckoutPage', () => {
  it('composes an order by tapping items and keeps the total up to date', async () => {
    const user = userEvent.setup();
    const fetchMock = renderCheckout({ isWide: true });

    await user.click(await screen.findByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: /^Pécheresse/ }));

    const lines = within(screen.getByRole('list', { name: 'Articles commandés' }));
    expect(lines.getAllByRole('listitem')).toHaveLength(2);
    expect(total()).toHaveTextContent('5,50');

    await user.click(screen.getByRole('button', { name: /Diminuer .* Pécheresse/ }));
    expect(lines.getAllByRole('listitem')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: /Augmenter .* Jupiler/ }));
    expect(total()).toHaveTextContent('4,50');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('clears the whole order', async () => {
    const user = userEvent.setup();
    renderCheckout({ isWide: true });

    await user.click(await screen.findByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: 'Vider la commande' }));

    expect(total()).toHaveTextContent('0,00');
    expect(screen.getByText(/Touchez un article/)).toBeInTheDocument();
  });

  it('shows the order on its own screen on a phone and keeps it when going back', async () => {
    const user = userEvent.setup();
    renderCheckout({ isWide: false });

    await user.click(await screen.findByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: /Voir la commande · 1.*1,50/ }));
    expect(total()).toHaveTextContent('1,50');
    expect(screen.queryByRole('list', { name: 'Articles de la soirée' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retour aux articles' }));
    expect(screen.getByRole('button', { name: /Voir la commande · 1/ })).toBeInTheDocument();
  });

  it.each([
    [404, /n’est plus ouverte/],
    [500, /Impossible de charger la caisse/],
  ])('explains an error %i', async (status, message) => {
    stubFetch(() => jsonResponse({}, status));
    renderWithRouter(<CheckoutPage eveningId={evening.id} />);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');
  });
});
