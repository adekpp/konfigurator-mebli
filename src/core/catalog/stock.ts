import type { HardwareItem } from './types';

/** Najkrótszy dostępny odcinek mieszczący przewidziane cięcie. */
export function selectStock(length: number, stock: readonly number[]): number | undefined {
  let selected: number | undefined;
  for (const candidate of stock) {
    if (candidate >= length && (selected === undefined || candidate < selected)) selected = candidate;
  }
  return selected;
}

/** Indeks konkretnej sztangi z oferty producenta. */
export function stockManufacturerCode(item: HardwareItem | undefined, length: number | undefined): string | undefined {
  if (length === undefined || (item?.kind !== 'track' && item?.kind !== 'profile')) return undefined;
  return item.stockCodes?.[String(length)] ?? item.manufacturerCode;
}
