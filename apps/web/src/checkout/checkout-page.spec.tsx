import { newSaleSchema, type BarSale, type EveningCheckout } from '@ardoise/types';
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

const sale: BarSale = {
  id: '5a1e0000-0000-4000-8000-000000000001',
  confirmedAt: '2026-12-11T20:00:00.000Z',
  paymentStatus: 'PAID',
  totalCents: 150,
};

const sentSales = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls
    .filter(([url]) => url.endsWith(`/evenings/${evening.id}/sales`))
    .map(([, init]) =>
      newSaleSchema.parse(JSON.parse(typeof init?.body === 'string' ? init.body : '')),
    );

function renderCheckout({
  isWide,
  respondToSale = () => jsonResponse(sale, 201),
}: {
  isWide: boolean;
  respondToSale?: () => Response;
}) {
  vi.stubGlobal('matchMedia', () => ({
    matches: isWide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const fetchMock = stubFetch((url) =>
    url.endsWith('/sales') ? respondToSale() : jsonResponse(evening),
  );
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

  it('confirms the order and starts a new one', async () => {
    const user = userEvent.setup();
    const fetchMock = renderCheckout({ isWide: true });
    expect(await screen.findByRole('button', { name: 'Encaisser' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: 'Encaisser' }));

    expect(await screen.findByText(/Vente enregistrée · 1,50/)).toBeInTheDocument();
    expect(total()).toHaveTextContent('0,00');

    await user.click(screen.getByRole('button', { name: /^Pécheresse/ }));
    expect(screen.queryByText(/Vente enregistrée/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Encaisser' }));
    await screen.findByText(/Vente enregistrée/);

    const [first, second] = sentSales(fetchMock);
    expect(first?.lines).toEqual([{ saleItemId: evening.menu[0]?.saleItemId, quantity: 1 }]);
    expect(second?.lines).toEqual([{ saleItemId: evening.menu[1]?.saleItemId, quantity: 1 }]);
    expect(second?.id).not.toBe(first?.id);
  });

  it('goes back to the items on a phone once the sale is recorded', async () => {
    const user = userEvent.setup();
    renderCheckout({ isWide: false });

    await user.click(await screen.findByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: /Voir la commande/ }));
    await user.click(screen.getByRole('button', { name: 'Encaisser' }));

    expect(await screen.findByText(/Vente enregistrée/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Articles de la soirée' })).toBeInTheDocument();
  });

  it('keeps the order after a failure and retries it as the same sale', async () => {
    const user = userEvent.setup();
    const responses = [jsonResponse({}, 500), jsonResponse(sale, 201)];
    const fetchMock = renderCheckout({
      isWide: true,
      respondToSale: () => responses.shift() ?? jsonResponse({}, 500),
    });

    await user.click(await screen.findByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: 'Encaisser' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/commande est conservée/);
    expect(total()).toHaveTextContent('1,50');

    await user.click(screen.getByRole('button', { name: 'Encaisser' }));
    await screen.findByText(/Vente enregistrée/);
    const [first, second] = sentSales(fetchMock);
    expect(second).toEqual(first);
  });

  it.each([
    [409, /déjà été enregistrée/],
    [422, /n’est plus à la carte/],
  ])('explains a sale refused with %i', async (status, message) => {
    const user = userEvent.setup();
    renderCheckout({ isWide: true, respondToSale: () => jsonResponse({}, status) });

    await user.click(await screen.findByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: 'Encaisser' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('tells that the evening was closed in the meantime', async () => {
    const user = userEvent.setup();
    let isClosed = false;
    renderCheckout({ isWide: true });
    stubFetch((url) => {
      isClosed ||= url.endsWith('/sales');
      return isClosed ? jsonResponse({}, 404) : jsonResponse(evening);
    });

    await user.click(await screen.findByRole('button', { name: /^Jupiler/ }));
    await user.click(screen.getByRole('button', { name: 'Encaisser' }));

    expect(await screen.findByText(/n’est plus ouverte/)).toBeInTheDocument();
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
