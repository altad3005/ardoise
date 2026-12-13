import type { PackagingFormat } from '@ardoise/types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithQueryClient, stubFetch } from '../test-utils.tsx';
import { NewPackagingForm } from './new-packaging-form.tsx';

const productId = 'c0000000-0000-4000-8000-000000000001';
const formats: PackagingFormat[] = ['pack de 6', 'bac de 12'];

afterEach(() => {
  vi.unstubAllGlobals();
});

const renderForm = (onClose: () => void = () => {}) =>
  renderWithQueryClient(
    <NewPackagingForm productId={productId} formats={formats} onClose={onClose} />,
  );

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

async function chooseAndSubmit(format: PackagingFormat) {
  await userEvent.selectOptions(screen.getByLabelText('Conditionnement'), format);
  await submit();
}

describe('NewPackagingForm', () => {
  it('only offers the given formats', () => {
    renderForm();

    const options = within(screen.getByLabelText('Conditionnement')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Choisir…', ...formats]);
  });

  it('creates the packaging then closes', async () => {
    const fetchMock = stubFetch(() =>
      jsonResponse(
        {
          id: 'd0000000-0000-4000-8000-000000000042',
          label: 'bac de 12',
          unitCount: 12,
          isShared: false,
        },
        201,
      ),
    );
    const onClose = vi.fn<() => void>();
    renderForm(onClose);

    await chooseAndSubmit('bac de 12');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/management/products/${productId}/packagings`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ label: 'bac de 12' }),
      }),
    );
  });

  it('asks for a format when none is chosen, without calling the API', async () => {
    const fetchMock = stubFetch(() => jsonResponse({}, 500));
    renderForm();

    await submit();

    expect(screen.getByLabelText('Conditionnement')).toHaveAccessibleDescription(
      'Choisissez un conditionnement',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains that the product already has this packaging', async () => {
    stubFetch(() => jsonResponse({}, 409));
    renderForm();

    await chooseAndSubmit('bac de 12');

    await waitFor(() =>
      expect(screen.getByLabelText('Conditionnement')).toHaveAccessibleDescription(
        'Ce conditionnement existe déjà pour ce produit',
      ),
    );
  });
});
