/** Pojedyncze wypełnienie zachowuje klucz istniejących projektów. Podział rozróżnia części trwałym ID. */
export function slidingFillingKey(base: string, fillings: readonly { id: string }[], index: number): string {
  const part = fillings[index];
  return fillings.length > 1 && part ? `${base}:${part.id}` : base;
}
