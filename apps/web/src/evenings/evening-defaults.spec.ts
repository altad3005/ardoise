import { expect, it } from 'vitest';
import { defaultEveningName, toLocalIsoDate } from './evening-defaults.ts';

const fridayNight = new Date(2026, 11, 4, 23, 30);

it('names the evening after the day of the week', () => {
  expect(defaultEveningName(fridayNight)).toBe('Bar du vendredi');
});

it('keeps the local date, even late at night', () => {
  expect(toLocalIsoDate(fridayNight)).toBe('2026-12-04');
});
