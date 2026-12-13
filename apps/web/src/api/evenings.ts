import {
  eveningListSchema,
  eveningOpeningOptionsSchema,
  eveningSchema,
  type BarEvening,
  type EveningOpeningOptions,
  type NewEvening,
} from '@ardoise/types';
import { ApiError } from './api-error.ts';

const eveningsUrl = '/api/management/evenings';

export async function fetchOpenEvenings(): Promise<BarEvening[]> {
  return eveningListSchema.parse(await requestJson(`${eveningsUrl}/open`));
}

export async function fetchEveningOpeningOptions(): Promise<EveningOpeningOptions> {
  return eveningOpeningOptionsSchema.parse(await requestJson(`${eveningsUrl}/opening-options`));
}

export async function openEvening(newEvening: NewEvening): Promise<BarEvening> {
  return eveningSchema.parse(
    await requestJson(eveningsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newEvening),
    }),
  );
}

async function requestJson(url: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  return response.json();
}
