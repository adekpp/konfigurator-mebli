/**
 * Identyfikatory elementów projektu (ADR 0002, plan: „Identyfikatory i etykiety”).
 *
 * Identyfikatory mebli, brył, poziomów, węzłów, dzielników, wkładów i frontów pochodzą z licznika
 * `project.nextId` (np. `n17`) — deterministycznie, bez losowości. Nie mogą zawierać `/`, `:` ani `.`, bo te znaki
 * rozdzielają segmenty klucza formatki (`PartKey`, np. `n3/n5.n6/side:L`).
 */
import { z } from 'zod';

export const IdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'Identyfikator może zawierać tylko litery, cyfry, „_” i „-”');

export interface IdAllocator {
  /** Zwraca kolejny identyfikator (`n<k>`). */
  next(): string;
  /** Wartość `nextId` do zapisania w projekcie po alokacji. */
  readonly nextId: number;
}

export function createIdAllocator(nextId: number): IdAllocator {
  let counter = nextId;
  return {
    next: () => `n${counter++}`,
    get nextId() {
      return counter;
    },
  };
}

/** Numer `k` identyfikatora w postaci `n<k>` albo `null` dla innych identyfikatorów. */
export function numericIdValue(id: string): number | null {
  const m = /^n(0|[1-9]\d{0,14})$/.exec(id);
  return m?.[1] === undefined ? null : Number(m[1]);
}
