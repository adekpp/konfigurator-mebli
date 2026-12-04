/**
 * Kontrola licencji zależności produkcyjnych (issue #12; plan, „Licencje i zasoby”).
 *
 * Uruchomienie: `pnpm licenses:check` (to samo co `node scripts/check-licenses.ts`). Node 26 usuwa typy
 * natywnie, więc plik używa wyłącznie składni „erasable” (bez enumów, namespace i parameter properties)
 * i nie importuje innych plików TS.
 *
 * Dane: `pnpm licenses list --prod --json` — tylko pakiety, które trafiają do paczki aplikacji
 * (devDependencies nie są dystrybuowane). Zasady oceny (`evaluateLicenses`):
 * - licencja (także wyrażenie SPDX z OR / AND / WITH) musi dać się spełnić licencjami z `ALLOWED_LICENSES`;
 * - GPL, LGPL, AGPL i SSPL są zabronione, nawet gdyby ktoś dopisał je do listy dozwolonych;
 * - licencja pusta, nieznana („Unknown”, „SEE LICENSE IN …”) albo „UNLICENSED” jest błędem;
 * - świadome odstępstwo dla konkretnego pakietu to wpis w `scripts/license-exceptions.json`
 *   (pakiet + dokładny tekst licencji + uzasadnienie); zmiana licencji pakietu unieważnia wyjątek.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Licencje dozwolone w kodzie dystrybuowanym z aplikacją (identyfikatory SPDX, porównywane bez rozróżniania
 * wielkości liter). Wyłącznie licencje permisywne; każda inna wymaga przeglądu i wyjątku z uzasadnieniem.
 */
export const ALLOWED_LICENSES: readonly string[] = [
  'MIT',
  'MIT-0',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  '0BSD',
  'Zlib',
  'BlueOak-1.0.0',
  'Unlicense',
  'CC0-1.0',
  // Licencja czcionek (Inter przez @fontsource-variable/inter, później Roboto do PDF).
  'OFL-1.1',
];

/** Plik wyjątków (wpisy z uzasadnieniem, przeglądane w PR). */
export const EXCEPTIONS_FILE = fileURLToPath(new URL('./license-exceptions.json', import.meta.url));

/** Rodziny copyleft zabronione w paczce aplikacji (plan: „CI blokuje licencje GPL/AGPL/SSPL i nieznane”). */
const FORBIDDEN_ID = /^(?:A|L)?GPL|^SSPL/i;
/** To samo dla tekstów spoza SPDX, np. „GNU General Public License v3”. */
const FORBIDDEN_TEXT = /\b(?:A|L)?GPL|\bSSPL\b|General Public License|Server Side Public License/i;
/** Brak informacji o licencji (pnpm zgłasza wtedy „Unknown”) albo odesłanie do pliku, którego nie oceniamy. */
const UNKNOWN_TEXT = /^(?:unknown|none|n\/a)$|^see licen[cs]e in\b/i;
/** npm: „UNLICENSED” = kod zastrzeżony, autor nie udziela licencji. */
const UNLICENSED_TEXT = /^unlicensed$/i;

/** Wynik oceny licencji — kolejność od najlepszego do najgorszego (`SEVERITY`). */
export type LicenseStatus = 'allowed' | 'notAllowed' | 'unknown' | 'forbidden';

const SEVERITY: Readonly<Record<LicenseStatus, number>> = { allowed: 0, notAllowed: 1, unknown: 2, forbidden: 3 };

export interface LicenseAssessment {
  readonly status: LicenseStatus;
  /** Opis po polsku: dlaczego licencja jest (nie)dozwolona. */
  readonly detail: string;
}

/** Pakiet z wyniku `pnpm licenses list` (jedna pozycja na nazwę i licencję, wszystkie wersje razem). */
export interface PackageLicense {
  readonly name: string;
  readonly versions: readonly string[];
  readonly license: string;
}

/** Wpis w `scripts/license-exceptions.json`. */
export interface LicenseException {
  readonly name: string;
  /** Dokładny tekst licencji, który zaakceptowano (jak w `pnpm licenses list`). */
  readonly license: string;
  readonly reason: string;
}

export interface LicenseFinding extends LicenseAssessment {
  readonly pkg: PackageLicense;
  /** Wyjątek, który dopuścił pakiet o licencji spoza listy dozwolonych. */
  readonly exception?: LicenseException;
}

export interface LicenseReport {
  /** Ocena każdego pakietu (posortowane po nazwie). */
  readonly findings: readonly LicenseFinding[];
  /** Pakiety z licencją niedozwoloną i bez pasującego wyjątku — każdy jest błędem. */
  readonly errors: readonly LicenseFinding[];
  /** Pakiety dopuszczone wyjątkiem. */
  readonly excepted: readonly LicenseFinding[];
  /** Wyjątki, które niczego nie dopuściły (pakietu nie ma albo jego licencja jest już dozwolona). */
  readonly unusedExceptions: readonly LicenseException[];
}

type LicenseExpression =
  | { readonly kind: 'license'; readonly id: string }
  | { readonly kind: 'and' | 'or'; readonly left: LicenseExpression; readonly right: LicenseExpression };

const OPERATORS: ReadonlySet<string> = new Set(['AND', 'OR', 'WITH']);

/**
 * Parsuje wyrażenie licencji SPDX, np. `(MIT AND Zlib)`, `MIT OR Apache-2.0`, `Apache-2.0 WITH LLVM-exception`.
 * AND wiąże silniej niż OR (specyfikacja SPDX, załącznik D). Operatory przyjmujemy także małymi literami.
 * Zwraca `null`, gdy tekst nie jest poprawnym wyrażeniem.
 */
export function parseLicenseExpression(expression: string): LicenseExpression | null {
  const tokens = expression.replace(/[()]/g, ' $& ').trim().split(/\s+/).filter(Boolean);
  let pos = 0;

  const isOperator = (token: string | undefined, operator: string): boolean => token?.toUpperCase() === operator;
  const isLicenseId = (token: string | undefined): token is string =>
    token !== undefined && token !== '(' && token !== ')' && !OPERATORS.has(token.toUpperCase());

  function parseOr(): LicenseExpression | null {
    let left = parseAnd();
    while (left && isOperator(tokens[pos], 'OR')) {
      pos++;
      const right = parseAnd();
      if (!right) return null;
      left = { kind: 'or', left, right };
    }
    return left;
  }

  function parseAnd(): LicenseExpression | null {
    let left = parseWith();
    while (left && isOperator(tokens[pos], 'AND')) {
      pos++;
      const right = parseWith();
      if (!right) return null;
      left = { kind: 'and', left, right };
    }
    return left;
  }

  function parseWith(): LicenseExpression | null {
    const base = parsePrimary();
    if (!base || !isOperator(tokens[pos], 'WITH')) return base;
    pos++;
    // Wyjątek SPDX (WITH) tylko rozszerza uprawnienia, więc oceniamy licencję bazową.
    if (base.kind !== 'license' || !isLicenseId(tokens[pos])) return null;
    pos++;
    return base;
  }

  function parsePrimary(): LicenseExpression | null {
    const token = tokens[pos];
    if (token === '(') {
      pos++;
      const inner = parseOr();
      if (!inner || tokens[pos] !== ')') return null;
      pos++;
      return inner;
    }
    if (!isLicenseId(token)) return null;
    pos++;
    return { kind: 'license', id: token };
  }

  const result = parseOr();
  return result && pos === tokens.length ? result : null;
}

function normalizeId(id: string): string {
  // „Apache-2.0+” (przestarzały zapis „lub nowsza”) traktujemy jak licencję bazową.
  return id.replace(/\+$/, '').toLowerCase();
}

function assessId(id: string, allowed: ReadonlySet<string>): LicenseAssessment {
  if (FORBIDDEN_ID.test(id)) {
    return { status: 'forbidden', detail: `licencja copyleft ${id} jest zabroniona (GPL, LGPL, AGPL, SSPL)` };
  }
  if (UNLICENSED_TEXT.test(id)) return { status: 'unknown', detail: 'brak licencji (UNLICENSED — kod zastrzeżony)' };
  if (UNKNOWN_TEXT.test(id)) return { status: 'unknown', detail: `nieznana licencja (${id})` };
  if (allowed.has(normalizeId(id))) return { status: 'allowed', detail: `${id} jest na liście dozwolonych` };
  return { status: 'notAllowed', detail: `licencja ${id} jest spoza listy dozwolonych` };
}

function assessExpression(expression: LicenseExpression, allowed: ReadonlySet<string>): LicenseAssessment {
  if (expression.kind === 'license') return assessId(expression.id, allowed);
  const left = assessExpression(expression.left, allowed);
  const right = assessExpression(expression.right, allowed);
  // OR: wybieramy najkorzystniejszą licencję; AND: obowiązują wszystkie, więc decyduje najgorsza.
  const leftWins =
    expression.kind === 'or'
      ? SEVERITY[left.status] <= SEVERITY[right.status]
      : SEVERITY[left.status] >= SEVERITY[right.status];
  return leftWins ? left : right;
}

/** Ocenia tekst licencji jednego pakietu względem listy dozwolonych (bez wyjątków). */
export function assessLicense(license: string, allowlist: Iterable<string> = ALLOWED_LICENSES): LicenseAssessment {
  const allowed = new Set(Array.from(allowlist, normalizeId));
  const text = license.trim();
  if (text === '') return { status: 'unknown', detail: 'pusta licencja' };
  if (UNKNOWN_TEXT.test(text) || UNLICENSED_TEXT.test(text)) return assessId(text, allowed);
  const expression = parseLicenseExpression(text);
  if (expression) return assessExpression(expression, allowed);
  return FORBIDDEN_TEXT.test(text)
    ? { status: 'forbidden', detail: `licencja copyleft „${text}” jest zabroniona (GPL, LGPL, AGPL, SSPL)` }
    : { status: 'unknown', detail: `nierozpoznana licencja „${text}” (to nie jest wyrażenie SPDX)` };
}

/**
 * Ocenia licencje pakietów: dozwolone wg `allowlist`, pozostałe tylko z pasującym wyjątkiem
 * (ta sama nazwa pakietu i dokładnie ten sam tekst licencji).
 */
export function evaluateLicenses(
  packages: readonly PackageLicense[],
  allowlist: Iterable<string>,
  exceptions: readonly LicenseException[],
): LicenseReport {
  const allowed = Array.from(allowlist);
  const used = new Set<LicenseException>();

  const findings = [...packages]
    .sort((a, b) => compareText(a.name, b.name) || compareText(a.license, b.license))
    .map((pkg): LicenseFinding => {
      const assessment = assessLicense(pkg.license, allowed);
      if (assessment.status === 'allowed') return { pkg, ...assessment };

      const exception = exceptions.find((e) => e.name === pkg.name && e.license.trim() === pkg.license.trim());
      if (exception) {
        used.add(exception);
        return { pkg, ...assessment, exception };
      }

      const stale = exceptions.find((e) => e.name === pkg.name);
      const hint = stale
        ? `; wyjątek w pliku dotyczy licencji „${stale.license}” — licencja pakietu się zmieniła?`
        : '';
      return { pkg, status: assessment.status, detail: assessment.detail + hint };
    });

  return {
    findings,
    errors: findings.filter((f) => f.status !== 'allowed' && !f.exception),
    excepted: findings.filter((f) => f.exception),
    unusedExceptions: exceptions.filter((e) => !used.has(e)),
  };
}

function compareText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Spłaszcza wynik `pnpm licenses list --json`: `{ [licencja]: [{ name, versions, license, … }] }`.
 * Pakiety lokalne (`file:`) mają `versions: [null]` — takie wersje pomijamy.
 */
export function parsePnpmLicenses(data: unknown): PackageLicense[] {
  if (!isRecord(data)) {
    throw new Error('nieoczekiwany wynik `pnpm licenses list --json` — oczekiwano obiektu { licencja: pakiety[] }');
  }
  const packages: PackageLicense[] = [];
  for (const [group, entries] of Object.entries(data)) {
    if (!Array.isArray(entries)) throw new Error(`nieoczekiwany wynik pnpm: grupa „${group}” nie jest tablicą`);
    for (const entry of entries) {
      if (!isRecord(entry) || typeof entry.name !== 'string') {
        throw new Error(`nieoczekiwany wynik pnpm: wpis bez nazwy pakietu w grupie „${group}”`);
      }
      const versions = Array.isArray(entry.versions)
        ? entry.versions.filter((v): v is string => typeof v === 'string')
        : [];
      const license = typeof entry.license === 'string' ? entry.license : group;
      packages.push({ name: entry.name, versions, license });
    }
  }
  return packages;
}

/** Wczytuje i sprawdza strukturę pliku wyjątków: `{ "exceptions": [{ name, license, reason }] }`. */
export function parseLicenseExceptions(data: unknown): LicenseException[] {
  if (!isRecord(data) || !Array.isArray(data.exceptions)) {
    throw new Error('license-exceptions.json: oczekiwano obiektu z tablicą „exceptions”');
  }
  return data.exceptions.map((entry: unknown, index): LicenseException => {
    const where = `license-exceptions.json, exceptions[${index}]`;
    if (!isRecord(entry)) throw new Error(`${where}: oczekiwano obiektu { name, license, reason }`);
    const { name, license, reason } = entry;
    if (typeof name !== 'string' || name.trim() === '') throw new Error(`${where}: brak nazwy pakietu („name”)`);
    if (typeof license !== 'string' || license.trim() === '') {
      throw new Error(`${where}: brak zaakceptowanej licencji („license”)`);
    }
    if (typeof reason !== 'string' || reason.trim() === '') throw new Error(`${where}: brak uzasadnienia („reason”)`);
    return { name, license, reason };
  });
}

function describePackage(pkg: PackageLicense): string {
  return pkg.versions.length > 0 ? `${pkg.name}@${pkg.versions.join(', ')}` : pkg.name;
}

/** Raport tekstowy dla konsoli i logu CI. */
export function formatLicenseReport(report: LicenseReport): string[] {
  const counts = new Map<string, number>();
  for (const { pkg } of report.findings) counts.set(pkg.license, (counts.get(pkg.license) ?? 0) + 1);
  const width = Math.max(0, ...Array.from(counts.keys(), (license) => license.length));

  const lines = [`Licencje zależności produkcyjnych (pnpm licenses list --prod), pakietów: ${report.findings.length}`];
  for (const [license, count] of [...counts].sort((a, b) => b[1] - a[1] || compareText(a[0], b[0]))) {
    lines.push(`  ${license.padEnd(width)}  ${count}`);
  }

  if (report.excepted.length > 0) {
    lines.push('', 'Dopuszczone wyjątkiem (scripts/license-exceptions.json):');
    for (const f of report.excepted) {
      lines.push(`  - ${describePackage(f.pkg)}: ${f.pkg.license} — ${f.exception?.reason ?? ''}`);
    }
  }
  if (report.unusedExceptions.length > 0) {
    lines.push('', 'Uwaga: nieużywane wyjątki (pakietu nie ma albo licencja jest już dozwolona) — usuń je z pliku:');
    for (const e of report.unusedExceptions) lines.push(`  - ${e.name} (${e.license})`);
  }

  if (report.errors.length === 0) {
    lines.push('', 'OK: wszystkie licencje zależności produkcyjnych są dozwolone.');
    return lines;
  }
  lines.push('', `BŁĄD: licencje niedozwolone (pakietów: ${report.errors.length}):`);
  for (const f of report.errors)
    lines.push(`  - ${describePackage(f.pkg)}: ${f.pkg.license || '(pusta)'} — ${f.detail}`);
  lines.push(
    '',
    'Zamień pakiet albo — po przeglądzie licencji — dodaj wyjątek z uzasadnieniem do scripts/license-exceptions.json.',
  );
  return lines;
}

function readProductionLicenses(): PackageLicense[] {
  // Stałe polecenie bez danych z zewnątrz; execSync uruchamia je przez powłokę, dzięki czemu pnpm znajdzie się
  // także na Windows (pnpm.cmd / pnpm.exe), gdzie execFile bez powłoki nie uruchamia plików .cmd.
  const output = execSync('pnpm licenses list --prod --json', {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let data: unknown;
  try {
    data = JSON.parse(output);
  } catch {
    throw new Error(`pnpm licenses list nie zwrócił JSON: ${output.slice(0, 200)}`);
  }
  return parsePnpmLicenses(data);
}

function main(): number {
  const exceptions = parseLicenseExceptions(JSON.parse(readFileSync(EXCEPTIONS_FILE, 'utf8')));
  const report = evaluateLicenses(readProductionLicenses(), ALLOWED_LICENSES, exceptions);
  console.log(formatLicenseReport(report).join('\n'));
  if (process.env.GITHUB_ACTIONS === 'true') {
    for (const f of report.errors) {
      console.log(`::error title=Licencja niedozwolona::${describePackage(f.pkg)}: ${f.pkg.license} — ${f.detail}`);
    }
  }
  return report.errors.length > 0 ? 1 : 0;
}

if (import.meta.main) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`Błąd kontroli licencji: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
