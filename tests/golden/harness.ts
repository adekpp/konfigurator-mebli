/**
 * Harness wyników złotych (CLAUDE.md, „Testy”; opis: `docs/fixtures/README.md`).
 *
 * `expectGolden(wzorzec, plik, wynik)` porównuje wynik bajt po bajcie z `fixtures/golden/<wzorzec>/<plik>`:
 * - zgodność → test przechodzi, nieaktualny plik `<plik>.actual` jest usuwany;
 * - różnica albo brak wzorca → zapis `<plik>.actual` obok wzorca (ignorowany przez git) i błąd testu.
 *
 * Harness **nigdy nie zapisuje wzorca**. Zmianę akceptuje się ręcznie: przegląd `pnpm golden:diff`, porównanie
 * z ręcznym wyliczeniem w `docs/fixtures/`, przeniesienie pliku `.actual` na miejsce wzorca i opis zmiany w PR.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const GOLDEN_ROOT = fileURLToPath(new URL('../../fixtures/golden/', import.meta.url));
export const ACTUAL_SUFFIX = '.actual';

export type GoldenComparison =
  | { readonly status: 'match'; readonly goldenPath: string }
  | { readonly status: 'missing' | 'mismatch'; readonly goldenPath: string; readonly actualPath: string };

/** Nazwa wzorca lub ścieżka pliku względem jego katalogu: bez `..`, bez ścieżek bezwzględnych. */
const SAFE_SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

function assertRelative(path: string, what: string): void {
  const segments = path.split('/');
  if (segments.some((s) => !SAFE_SEGMENT.test(s) || s === '..')) {
    throw new Error(`Harness wyników złotych: niedozwolona ${what} „${path}”`);
  }
}

/** Porównuje wynik z plikiem wzorca; przy różnicy zapisuje `<wzorzec>.actual`. Nie rzuca wyjątków. */
export function compareGolden(goldenPath: string, actual: string): GoldenComparison {
  const actualPath = `${goldenPath}${ACTUAL_SUFFIX}`;
  const golden = existsSync(goldenPath) ? readFileSync(goldenPath, 'utf8') : null;
  if (golden === actual) {
    rmSync(actualPath, { force: true });
    return { status: 'match', goldenPath };
  }
  mkdirSync(dirname(actualPath), { recursive: true });
  writeFileSync(actualPath, actual, 'utf8');
  return { status: golden === null ? 'missing' : 'mismatch', goldenPath, actualPath };
}

/** Test przechodzi tylko wtedy, gdy wynik jest identyczny ze wzorcem `fixtures/golden/<fixture>/<file>`. */
export function expectGolden(fixture: string, file: string, actual: string, root: string = GOLDEN_ROOT): void {
  assertRelative(fixture, 'nazwa wzorca');
  assertRelative(file, 'ścieżka pliku');
  const result = compareGolden(join(root, fixture, ...file.split('/')), actual);
  if (result.status === 'match') return;
  const what = result.status === 'missing' ? 'Brak pliku wzorca' : 'Wynik różni się od wzorca';
  throw new Error(
    [
      `${what}: ${result.goldenPath}`,
      `Wynik zapisano w: ${result.actualPath}`,
      'Przejrzyj różnice: pnpm golden:diff',
      'Wzorzec zmienia się tylko ręcznie, po porównaniu z ręcznym wyliczeniem w docs/fixtures/ — harness go nie nadpisuje.',
    ].join('\n'),
  );
}
