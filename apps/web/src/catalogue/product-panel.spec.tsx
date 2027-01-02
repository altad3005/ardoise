import {
  packagingFormatSchema,
  packagingUnitCounts,
  type CatalogueProduct,
  type PurchasePackaging,
} from '@ardoise/types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithQueryClient, stubFetch } from '../test-utils.tsx';
import { ProductPanel } from './product-panel.tsx';

const jupiler: CatalogueProduct = {
  id: 'c0000000-0000-4000-8000-000000000001',
  name: 'Jupiler 25 cl',
  category: 'PILSNER',
  stockUnit: 'bouteille',
  isShared: true,
  isActive: true,
  hasNegativeStock: false,
};

const smallCrate: PurchasePackaging = {
  id: 'd0000000-0000-4000-8000-000000000042',
  label: 'bac de 12',
  unitCount: 12,
};

const largeCrate: PurchasePackaging = {
  id: 'd0000000-0000-4000-8000-000000000001',
  label: 'bac de 24',
  unitCount: 24,
};

const renderPanel = () =>
  renderWithQueryClient(
    <ProductPanel product={jupiler} isDeactivating={false} onDeactivate={() => {}} />,
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProductPanel', () => {
  it('explains what the purchase section is for', async () => {
    stubFetch(() => jsonResponse([]));
    renderPanel();

    expect(await screen.findByRole('heading', { name: 'Achat' })).toBeInTheDocument();
    expect(screen.getByText("Comment vous l'achetez au magasin.")).toBeInTheDocument();
  });

  it('lists the packagings as a number of stock units', async () => {
    stubFetch((url) => jsonResponse(url.endsWith('/packagings') ? [smallCrate, largeCrate] : []));
    renderPanel();

    const packagings = await screen.findByRole('list', { name: "Conditionnements d'achat" });
    const [smallItem, largeItem] = within(packagings).getAllByRole('listitem');
    expect(smallItem).toHaveTextContent('bac de 12 = 12 bouteilles');
    expect(largeItem).toHaveTextContent('bac de 24 = 24 bouteilles');
  });

  it('lets any packaging be deleted', async () => {
    const fetchMock = stubFetch((url, init) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : jsonResponse(url.endsWith('/packagings') ? [smallCrate, largeCrate] : []),
    );
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer bac de 24' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/management/products/${jupiler.id}/packagings/${largeCrate.id}`,
        { method: 'DELETE' },
      ),
    );
  });

  it('says when the product has no packaging', async () => {
    stubFetch(() => jsonResponse([]));
    renderPanel();

    expect(await screen.findByText('Aucun conditionnement : achat à l’unité')).toBeInTheDocument();
  });

  it('opens the packaging form', async () => {
    stubFetch(() => jsonResponse([]));
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: "+ Conditionnement d'achat" }));

    expect(screen.getByLabelText('Conditionnement')).toBeInTheDocument();
  });

  it('does not offer the formats the product already has', async () => {
    stubFetch((url) => jsonResponse(url.endsWith('/packagings') ? [smallCrate, largeCrate] : []));
    renderPanel();

    await userEvent.click(await screen.findByRole('button', { name: "+ Conditionnement d'achat" }));

    const options = within(screen.getByLabelText('Conditionnement')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Choisir…',
      'pack de 4',
      'pack de 6',
      'carton de 6',
      'carton de 12',
      'pack de 24',
    ]);
  });

  it('hides the add button when the product has every format', async () => {
    const everyFormat = packagingFormatSchema.options.map((label, index) => ({
      id: `d0000000-0000-4000-8000-00000000010${index}`,
      label,
      unitCount: packagingUnitCounts[label],
    }));
    stubFetch((url) => jsonResponse(url.endsWith('/packagings') ? everyFormat : []));
    renderPanel();

    await screen.findByRole('list', { name: "Conditionnements d'achat" });

    expect(
      screen.queryByRole('button', { name: "+ Conditionnement d'achat" }),
    ).not.toBeInTheDocument();
  });
});
