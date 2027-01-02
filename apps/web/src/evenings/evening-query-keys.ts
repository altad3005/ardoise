export const eveningsQueryKey = ['evenings'];

export const openEveningsQueryKey = [...eveningsQueryKey, 'open'];

export const openingOptionsQueryKey = [...eveningsQueryKey, 'opening-options'];

export const eveningCheckoutQueryKey = (eveningId: string) => [
  ...eveningsQueryKey,
  eveningId,
  'checkout',
];
