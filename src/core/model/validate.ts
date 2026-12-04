/**
 * Parsowanie z czytelnymi błędami po polsku: każdy błąd ma ścieżkę (np. `units[0].dims.w`) i komunikat.
 */
import { z } from 'zod';
import { formatIssuePath, type Project, ProjectSchema } from './schema';

export interface SchemaIssue {
  /** Ścieżka w danych, np. `units[0].bodies[0].tiers[0].interior.sizes`; pusta = cały obiekt. */
  readonly path: string;
  readonly message: string;
}

export type ParseResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly issues: SchemaIssue[] };

const TYPE_NAMES: Readonly<Record<string, string>> = {
  string: 'tekstu',
  number: 'liczby',
  int: 'liczby całkowitej',
  boolean: 'wartości tak/nie',
  object: 'obiektu',
  array: 'listy',
  literal: 'stałej wartości',
};

function describeInput(input: unknown): string {
  if (input === null) return 'null';
  if (Array.isArray(input)) return 'listę';
  switch (typeof input) {
    case 'string':
      return 'tekst';
    case 'number':
      return Number.isInteger(input) ? 'liczbę całkowitą' : 'liczbę';
    case 'boolean':
      return 'wartość tak/nie';
    case 'object':
      return 'obiekt';
    default:
      return typeof input;
  }
}

function bound(inclusive: boolean | undefined, op: '>' | '<', value: unknown): string {
  return `${op}${inclusive ? '=' : ''} ${String(value)}`.replace('>=', '≥').replace('<=', '≤');
}

/** Komunikaty dla najczęstszych błędów; pozostałe obsługuje polska lokalizacja zod. */
const polishErrors: z.core.$ZodErrorMap = (iss) => {
  switch (iss.code) {
    case 'invalid_type':
      if (iss.input === undefined) return 'Brak wymaganego pola';
      return `Oczekiwano ${TYPE_NAMES[iss.expected] ?? iss.expected}, otrzymano ${describeInput(iss.input)}`;
    case 'too_small':
      if (iss.origin === 'array') return `Za mało elementów (min. ${String(iss.minimum)})`;
      if (iss.origin === 'string') return `Tekst jest za krótki (min. ${String(iss.minimum)} znaków)`;
      return `Wartość musi być ${bound(iss.inclusive, '>', iss.minimum)}`;
    case 'too_big':
      if (iss.origin === 'array') return `Za dużo elementów (maks. ${String(iss.maximum)})`;
      if (iss.origin === 'string') return `Tekst jest za długi (maks. ${String(iss.maximum)} znaków)`;
      return `Wartość musi być ${bound(iss.inclusive, '<', iss.maximum)}`;
    case 'unrecognized_keys':
      return `Nieznane pola: ${iss.keys.join(', ')}`;
    case 'invalid_value':
      return `Dozwolone wartości: ${iss.values.map((v) => JSON.stringify(v)).join(', ')}`;
    default:
      return z.locales.pl().localeError(iss);
  }
};

function toIssues(error: z.ZodError): SchemaIssue[] {
  return error.issues.map((issue) => ({ path: formatIssuePath(issue.path), message: issue.message }));
}

/** Parsuje dane dowolnym schematem z polskimi komunikatami błędów. */
export function parseWith<T>(schema: z.ZodType<T>, input: unknown): ParseResult<T> {
  const result = schema.safeParse(input, { error: polishErrors });
  return result.success ? { ok: true, value: result.data } : { ok: false, issues: toIssues(result.error) };
}

/** Waliduje projekt (kształt i spójność). */
export function parseProject(input: unknown): ParseResult<Project> {
  return parseWith(ProjectSchema, input);
}

/** Błędy w jednej linii każdy: `ścieżka: komunikat`. */
export function formatIssues(issues: readonly SchemaIssue[]): string[] {
  return issues.map((i) => (i.path === '' ? i.message : `${i.path}: ${i.message}`));
}
