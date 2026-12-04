/** Najkrótszy dostępny odcinek mieszczący przewidziane cięcie. */
export function selectStock(length: number, stock: readonly number[]): number | undefined {
  let selected: number | undefined;
  for (const candidate of stock) {
    if (candidate >= length && (selected === undefined || candidate < selected)) selected = candidate;
  }
  return selected;
}
