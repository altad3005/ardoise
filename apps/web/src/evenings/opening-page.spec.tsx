import {
  newEveningSchema,
  type CatalogueSaleItem,
  type EveningOpeningOptions,
  type NewEvening,
} from '@ardoise/types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithQueryClient, stubFetch } from '../test-utils.tsx';
import { OpeningPage } from './opening-page.tsx';

const bar = { id: 'f2000000-0000-4000-8000-000000000001', name: 'Bar' };
const mainRegister = {
  id: 'd0000000-0000-4000-8000-000000000001',
  name: 'Caisse du bar',
  isAvailable: true,
};
const outdoorRegister = {
  id: 'd0000000-0000-4000-8000-000000000002',
  name: 'Bar extérieur',
  isAvailable: false,
};
const defaultOptions: EveningOpeningOptions = {
  projects: [bar],
  cashAccounts: [mainRegister, outdoorRegister],
  defaultProjectId: bar.id,
  defaultCashAccountId: mainRegister.id,
};

const beer: CatalogueSaleItem = {
  id: 'e0000000-0000-4000-8000-000000000001',
  productId: 'c0000000-0000-4000-8000-000000000001',
  name: 'Jupiler 25 cl',
  consumedQuantity: 1,
  basePriceCents: 150,
  isActive: true,
  menuPosition: 0,
};
const unpricedItem: CatalogueSaleItem = {
  ...beer,
  id: 'e0000000-0000-4000-8000-000000000002',
  name: 'Verre de pastis',
  basePriceCents: null,
  menuPosition: 1,
};
const entryTicket: CatalogueSaleItem = {
  ...beer,
  id: 'e0000000-0000-4000-8000-000000000003',
  productId: null,
  name: 'Entrée soirée',
  consumedQuantity: null,
  basePriceCents: 500,
  menuPosition: null,
};

function stubApi({
  options = defaultOptions,
  menu = [beer],
  openingStatus = 201,
}: {
  options?: EveningOpeningOptions;
  menu?: CatalogueSaleItem[];
  openingStatus?: number;
} = {}) {
  return stubFetch((url, init) => {
    if (init?.method === 'POST') {
      const { menu: _menu, ...details } = parseEvening(init.body);
      return jsonResponse(
        {
          ...details,
          id: 'a1000000-0000-4000-8000-000000000001',
          status: 'OPEN',
          openedAt: '2026-12-11T19:14:00.000Z',
        },
        openingStatus,
      );
    }
    if (url.endsWith('/opening-options')) {
      return jsonResponse(options);
    }
    return jsonResponse(url.endsWith('/menu') ? menu : [beer, unpricedItem, entryTicket]);
  });
}

function parseEvening(body: BodyInit | null | undefined): NewEvening {
  return newEveningSchema.parse(typeof body === 'string' ? JSON.parse(body) : null);
}

function sentEvening(fetchMock: ReturnType<typeof stubApi>): NewEvening | null {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
  return call ? parseEvening(call[1]?.body) : null;
}

function renderPage() {
  const onOpened = vi.fn<() => void>();
  renderWithQueryClient(<OpeningPage onOpened={onOpened} />);
  return { onOpened, user: userEvent.setup() };
}

async function goToMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Fond de caisse (€)'), '50');
  await user.click(screen.getByRole('button', { name: 'Continuer vers la carte' }));
}

const confirm = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Confirmer et ouvrir la caisse' }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OpeningPage', () => {
  it('opens an evening by only typing the cash float and confirming', async () => {
    const fetchMock = stubApi();
    const { onOpened, user } = renderPage();

    await goToMenu(user);
    await confirm(user);

    await waitFor(() => expect(onOpened).toHaveBeenCalledOnce());
    expect(sentEvening(fetchMock)).toMatchObject({
      name: expect.stringMatching(/^Bar du /),
      projectId: bar.id,
      cashAccountId: mainRegister.id,
      openingFloatCents: 5000,
      menu: [{ saleItemId: beer.id, priceCents: 150 }],
    });
  });

  it('sends the prices changed for the evening', async () => {
    const fetchMock = stubApi();
    const { onOpened, user } = renderPage();
    await goToMenu(user);

    const price = screen.getByLabelText('Prix de Jupiler 25 cl ce soir (€)');
    await user.clear(price);
    await user.type(price, '2,20');
    await confirm(user);

    await waitFor(() => expect(onOpened).toHaveBeenCalledOnce());
    expect(sentEvening(fetchMock)?.menu).toEqual([{ saleItemId: beer.id, priceCents: 220 }]);
  });

  it('puts the base prices back', async () => {
    stubApi();
    const { user } = renderPage();
    await goToMenu(user);

    const price = screen.getByLabelText('Prix de Jupiler 25 cl ce soir (€)');
    await user.type(price, '9');
    await user.click(screen.getByRole('button', { name: 'Reprendre les prix de base' }));

    expect(price).toHaveValue('1,50');
  });

  it('adds and removes items for the evening only', async () => {
    const fetchMock = stubApi();
    const { onOpened, user } = renderPage();
    await goToMenu(user);

    await user.type(screen.getByLabelText('Ajouter un article'), 'entrée');
    await user.click(await screen.findByRole('option', { name: /Entrée soirée/ }));
    await user.click(screen.getByRole('button', { name: 'Retirer Jupiler 25 cl de la soirée' }));
    await confirm(user);

    await waitFor(() => expect(onOpened).toHaveBeenCalledOnce());
    expect(sentEvening(fetchMock)?.menu).toEqual([{ saleItemId: entryTicket.id, priceCents: 500 }]);
  });

  it('requires a price for an item without base price', async () => {
    const fetchMock = stubApi({ menu: [beer, unpricedItem] });
    const { user } = renderPage();
    await goToMenu(user);

    await confirm(user);

    expect(screen.getByText('Indiquez un prix, par exemple 2,50')).toBeInTheDocument();
    expect(screen.getByLabelText('Prix de Verre de pastis ce soir (€)')).toBeInvalid();
    expect(sentEvening(fetchMock)).toBeNull();
  });

  it('requires at least one item on the menu', async () => {
    const fetchMock = stubApi({ menu: [] });
    const { user } = renderPage();
    await goToMenu(user);

    await confirm(user);

    expect(screen.getByText('Ajoutez au moins un article à la carte')).toBeInTheDocument();
    expect(sentEvening(fetchMock)).toBeNull();
  });

  it('requires a project, a cash account and a cash float', async () => {
    stubApi({ options: { ...defaultOptions, defaultProjectId: null, defaultCashAccountId: null } });
    const { user } = renderPage();

    await user.click(await screen.findByRole('button', { name: 'Continuer vers la carte' }));

    expect(screen.getByText('Choisissez un projet')).toBeInTheDocument();
    expect(screen.getByText('Choisissez un compte caisse')).toBeInTheDocument();
    expect(screen.getByText('Indiquez un montant, par exemple 50,00')).toBeInTheDocument();
  });

  it('does not offer a cash account already used by an open evening', async () => {
    stubApi({ options: { ...defaultOptions, defaultCashAccountId: outdoorRegister.id } });
    renderPage();

    const select = await screen.findByLabelText('Compte caisse');
    expect(select).toHaveValue('');
    expect(
      within(select).getByRole('option', { name: 'Bar extérieur — déjà utilisée' }),
    ).toBeDisabled();
  });

  it('goes back to the cash account when another evening just took it', async () => {
    stubApi({ openingStatus: 409 });
    const { onOpened, user } = renderPage();
    await goToMenu(user);

    await confirm(user);

    expect(
      await screen.findByText('Une autre soirée vient d’être ouverte sur cette caisse'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Fond de caisse (€)')).toHaveValue('50');
    expect(onOpened).not.toHaveBeenCalled();
  });

  it('keeps the menu and shows an error when the opening fails', async () => {
    stubApi({ openingStatus: 500 });
    const { user } = renderPage();
    await goToMenu(user);

    await confirm(user);

    expect(
      await screen.findByText('Une erreur est survenue, réessayez plus tard'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Prix de Jupiler 25 cl ce soir (€)')).toBeInTheDocument();
  });
});
