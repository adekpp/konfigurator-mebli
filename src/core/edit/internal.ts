/**
 * Pomocnicze operacje na polach opcjonalnych (`exactOptionalPropertyTypes`: pole albo jest, albo go nie ma —
 * nigdy `undefined`, więc projekt po `JSON.stringify` i z powrotem jest identyczny).
 */

/** Kopia obiektu bez pola `key`. */
export function omit<T extends object, K extends keyof T>(obj: T, key: K): Omit<T, K> {
  const { [key]: _omitted, ...rest } = obj;
  return rest;
}

/**
 * Zmiana pola opcjonalnego: `undefined` — bez zmian, `null` — usunięcie pola, inna wartość — ustawienie.
 */
export function setOrClear<T extends object, K extends keyof T>(obj: T, key: K, value: T[K] | null | undefined): T {
  if (value === undefined) return obj;
  if (value === null) return omit(obj, key) as T;
  return { ...obj, [key]: value };
}
