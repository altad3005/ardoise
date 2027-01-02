import {
  eveningCheckoutSchema,
  eveningListSchema,
  eveningOpeningOptionsSchema,
  eveningSchema,
  saleSchema,
  type BarEvening,
  type BarSale,
  type EveningCheckout,
  type EveningOpeningOptions,
  type NewEvening,
  type NewSale,
} from '@ardoise/types';
import { ApiError } from './api-error.ts';

const eveningsUrl = '/api/management/evenings';

export async function fetchOpenEvenings(): Promise<BarEvening[]> {
  return eveningListSchema.parse(await requestJson(`${eveningsUrl}/open`));
}

export async function fetchEveningOpeningOptions(): Promise<EveningOpeningOptions> {
  return eveningOpeningOptionsSchema.parse(await requestJson(`${eveningsUrl}/opening-options`));
}

export async function fetchEveningCheckout(eveningId: string): Promise<EveningCheckout> {
  return eveningCheckoutSchema.parse(await requestJson(`${eveningsUrl}/${eveningId}/checkout`));
}

export async function openEvening(newEvening: NewEvening): Promise<BarEvening> {
  return eveningSchema.parse(await postJson(eveningsUrl, newEvening));
}

export async function confirmSale(eveningId: string, newSale: NewSale): Promise<BarSale> {
  return saleSchema.parse(await postJson(`${eveningsUrl}/${eveningId}/sales`, newSale));
}

function postJson(url: string, body: object): Promise<unknown> {
  return requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function requestJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  return response.json();
}
