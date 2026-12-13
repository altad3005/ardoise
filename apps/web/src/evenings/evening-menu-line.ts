import { salePriceCentsSchema, type CatalogueSaleItem, type EveningMenuItem } from '@ardoise/types';
import { toPriceInput } from '../forms/number-format.ts';
import { parsePriceInCents } from '../forms/number-input.ts';

export interface EveningMenuLine {
  saleItemId: string;
  name: string;
  basePriceCents: number | null;
  price: string;
}

export function toMenuLine({ id, name, basePriceCents }: CatalogueSaleItem): EveningMenuLine {
  return { saleItemId: id, name, basePriceCents, price: basePriceInput(basePriceCents) };
}

export function withBasePrice(line: EveningMenuLine): EveningMenuLine {
  return line.basePriceCents === null
    ? line
    : { ...line, price: basePriceInput(line.basePriceCents) };
}

export function isPriceValid(line: EveningMenuLine): boolean {
  return salePriceCentsSchema.safeParse(parsePriceInCents(line.price)).success;
}

export function isPriceChanged(line: EveningMenuLine): boolean {
  return parsePriceInCents(line.price) !== line.basePriceCents;
}

export function toEveningMenuItem({ saleItemId, price }: EveningMenuLine): EveningMenuItem {
  return { saleItemId, priceCents: parsePriceInCents(price) };
}

function basePriceInput(basePriceCents: number | null): string {
  return basePriceCents === null ? '' : toPriceInput(basePriceCents);
}
