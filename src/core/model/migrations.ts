/**
 * Łańcuch migracji projektu (ADR 0002). Krok `v → v + 1` dostaje surowe dane projektu w wersji `v`
 * i zwraca dane w wersji `v + 1` (łącznie z polem `schemaVersion`). Kroki są czystymi funkcjami;
 * wynik ostatniego kroku waliduje dopiero `ProjectSchema`.
 *
 * Każda zmiana schematu (także dodanie pola opcjonalnego) podnosi `SCHEMA_VERSION` i dodaje krok,
 * bo schematy są ścisłe: starsza aplikacja odrzuci plik z nieznanymi polami.
 */
import { SCHEMA_VERSION } from './schema';

export type Migration = (raw: Readonly<Record<string, unknown>>) => Record<string, unknown>;

/** Rejestr kroków: klucz = wersja źródłowa. */
export type MigrationRegistry = Readonly<Record<number, Migration>>;

export const MIGRATIONS: MigrationRegistry = {
  // Starszy projekt nie miał zaakceptowanych diagnostyk. Pole jest opcjonalne.
  1: (raw) => ({ ...raw, schemaVersion: 2 }),
  // Brak nadpisania słojów oznacza dziedziczenie orientacji z katalogu.
  2: (raw) => ({ ...raw, schemaVersion: 3 }),
  // Brak strony w zapisanych drzwiach przesuwnych oznacza przód korpusu.
  3: (raw) => ({ ...raw, schemaVersion: 4 }),
  // Brak układu drążków oznacza jeden drążek na dotychczasowej osi.
  4: (raw) => ({ ...raw, schemaVersion: 5 }),
};

export type MigrateResult =
  | { readonly ok: true; readonly raw: Record<string, unknown> }
  | { readonly ok: false; readonly error: MigrateError };

export type MigrateError =
  | { readonly kind: 'newerVersion'; readonly version: number; readonly supported: number }
  | { readonly kind: 'missingStep'; readonly from: number }
  | { readonly kind: 'stepFailed'; readonly from: number; readonly message: string };

/**
 * Przeprowadza surowe dane projektu z wersji `from` do `to`. Nie waliduje wyniku — to zadanie `ProjectSchema`.
 */
export function migrate(
  raw: Readonly<Record<string, unknown>>,
  from: number,
  to: number = SCHEMA_VERSION,
  registry: MigrationRegistry = MIGRATIONS,
): MigrateResult {
  if (from > to) return { ok: false, error: { kind: 'newerVersion', version: from, supported: to } };
  let current: Record<string, unknown> = { ...raw };
  for (let v = from; v < to; v++) {
    const step = registry[v];
    if (!step) return { ok: false, error: { kind: 'missingStep', from: v } };
    try {
      current = step(current);
    } catch (e) {
      return { ok: false, error: { kind: 'stepFailed', from: v, message: e instanceof Error ? e.message : String(e) } };
    }
    if (current.schemaVersion !== v + 1) {
      return {
        ok: false,
        error: { kind: 'stepFailed', from: v, message: `krok nie ustawił schemaVersion = ${v + 1}` },
      };
    }
  }
  return { ok: true, raw: current };
}
