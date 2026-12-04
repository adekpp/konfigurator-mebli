/**
 * Testy kontroli licencji (scripts/check-licenses.ts, issue #12).
 * Sprawdzamy czystą logikę oceny — bez uruchamiania pnpm.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_LICENSES,
  assessLicense,
  EXCEPTIONS_FILE,
  evaluateLicenses,
  type LicenseException,
  type PackageLicense,
  parseLicenseExceptions,
  parseLicenseExpression,
  parsePnpmLicenses,
} from '../../scripts/check-licenses';

function pkg(name: string, license: string, versions: readonly string[] = ['1.0.0']): PackageLicense {
  return { name, license, versions };
}

describe('assessLicense — pojedyncze licencje', () => {
  it.each(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', '0BSD', 'OFL-1.1', 'CC0-1.0', 'BlueOak-1.0.0'])(
    '%s jest dozwolona',
    (license) => {
      expect(assessLicense(license).status).toBe('allowed');
    },
  );

  it('porównuje identyfikatory SPDX bez rozróżniania wielkości liter', () => {
    expect(assessLicense('mit').status).toBe('allowed');
    expect(assessLicense('apache-2.0').status).toBe('allowed');
  });

  it.each([
    'GPL-3.0-only',
    'GPL-2.0-or-later',
    'GPL-2.0+',
    'GPL-3.0',
    'LGPL-2.1-or-later',
    'LGPL-3.0-only',
    'AGPL-3.0-only',
    'SSPL-1.0',
  ])('%s jest zabroniona (copyleft)', (license) => {
    const result = assessLicense(license);
    expect(result.status).toBe('forbidden');
    expect(result.detail).toContain('zabroniona');
  });

  it.each([
    ['GNU General Public License v3', 'forbidden'],
    ['Unknown', 'unknown'],
    ['', 'unknown'],
    ['   ', 'unknown'],
    ['SEE LICENSE IN LICENSE.txt', 'unknown'],
    ['UNLICENSED', 'unknown'],
    ['(MIT', 'unknown'],
    ['MIT OR', 'unknown'],
    ['MIT Apache-2.0', 'unknown'],
  ] as const)('„%s” → %s', (license, status) => {
    expect(assessLicense(license).status).toBe(status);
  });

  it('licencja spoza listy dozwolonych (np. MPL-2.0) jest błędem innego rodzaju niż copyleft', () => {
    const result = assessLicense('MPL-2.0');
    expect(result.status).toBe('notAllowed');
    expect(result.detail).toContain('spoza listy dozwolonych');
  });

  it('GPL pozostaje zabroniona, nawet gdy ktoś dopisze ją do listy dozwolonych', () => {
    expect(assessLicense('GPL-3.0-only', [...ALLOWED_LICENSES, 'GPL-3.0-only']).status).toBe('forbidden');
  });
});

describe('assessLicense — wyrażenia SPDX', () => {
  it.each([
    ['MIT OR Apache-2.0', 'allowed'],
    ['(MIT OR GPL-3.0-only)', 'allowed'],
    ['GPL-2.0-only OR MPL-2.0', 'notAllowed'],
    ['(MIT AND Zlib)', 'allowed'],
    ['MIT AND GPL-3.0-only', 'forbidden'],
    ['MIT AND (Apache-2.0 OR GPL-3.0-only)', 'allowed'],
    ['MIT AND MPL-2.0', 'notAllowed'],
    ['mit or apache-2.0', 'allowed'],
    ['Apache-2.0 WITH LLVM-exception', 'allowed'],
    ['GPL-2.0-only WITH Classpath-exception-2.0', 'forbidden'],
    ['MIT OR (GPL-3.0-only AND SSPL-1.0)', 'allowed'],
  ] as const)('%s → %s', (license, status) => {
    expect(assessLicense(license).status).toBe(status);
  });

  it('AND wiąże silniej niż OR', () => {
    expect(parseLicenseExpression('MIT OR ISC AND Zlib')).toEqual({
      kind: 'or',
      left: { kind: 'license', id: 'MIT' },
      right: { kind: 'and', left: { kind: 'license', id: 'ISC' }, right: { kind: 'license', id: 'Zlib' } },
    });
  });

  it.each(['', '()', 'MIT AND', 'AND MIT', 'MIT WITH', '(MIT OR ISC', 'MIT) OR (ISC', '(MIT AND ISC) WITH X'])(
    'niepoprawne wyrażenie „%s” → null',
    (expression) => {
      expect(parseLicenseExpression(expression)).toBeNull();
    },
  );
});

describe('evaluateLicenses', () => {
  it('lista z samymi licencjami dozwolonymi nie ma błędów', () => {
    const report = evaluateLicenses(
      [pkg('react', 'MIT'), pkg('lucide-react', 'ISC'), pkg('@fontsource-variable/inter', 'OFL-1.1')],
      ALLOWED_LICENSES,
      [],
    );
    expect(report.errors).toEqual([]);
    expect(report.findings.map((f) => f.status)).toEqual(['allowed', 'allowed', 'allowed']);
  });

  it('pakiet GPL powoduje błąd', () => {
    const report = evaluateLicenses([pkg('react', 'MIT'), pkg('gpl-pkg', 'GPL-3.0-only')], ALLOWED_LICENSES, []);
    expect(report.errors).toHaveLength(1);
    expect(report.errors[0]?.pkg.name).toBe('gpl-pkg');
    expect(report.errors[0]?.status).toBe('forbidden');
  });

  it('pakiety z licencją nieznaną lub pustą powodują błąd', () => {
    const report = evaluateLicenses([pkg('a', 'Unknown'), pkg('b', '')], ALLOWED_LICENSES, []);
    expect(report.errors.map((f) => [f.pkg.name, f.status])).toEqual([
      ['a', 'unknown'],
      ['b', 'unknown'],
    ]);
  });

  it('sortuje wyniki po nazwie pakietu (raport deterministyczny)', () => {
    const report = evaluateLicenses([pkg('zod', 'MIT'), pkg('clsx', 'MIT'), pkg('react', 'MIT')], ALLOWED_LICENSES, []);
    expect(report.findings.map((f) => f.pkg.name)).toEqual(['clsx', 'react', 'zod']);
  });

  describe('wyjątki', () => {
    const mplException: LicenseException = {
      name: 'mpl-pkg',
      license: 'MPL-2.0',
      reason: 'Plik niemodyfikowany, źródło dostępne w npm; zaakceptowano w PR #0 (przykład testowy).',
    };

    it('wyjątek z tą samą nazwą i licencją dopuszcza pakiet', () => {
      const report = evaluateLicenses([pkg('mpl-pkg', 'MPL-2.0')], ALLOWED_LICENSES, [mplException]);
      expect(report.errors).toEqual([]);
      expect(report.excepted).toHaveLength(1);
      expect(report.excepted[0]?.exception).toBe(mplException);
      expect(report.unusedExceptions).toEqual([]);
    });

    it('wyjątek nie działa po zmianie licencji pakietu', () => {
      const report = evaluateLicenses([pkg('mpl-pkg', 'GPL-3.0-only')], ALLOWED_LICENSES, [mplException]);
      expect(report.errors).toHaveLength(1);
      expect(report.errors[0]?.detail).toContain('licencja pakietu się zmieniła');
      expect(report.unusedExceptions).toEqual([mplException]);
    });

    it('wyjątek dla innego pakietu nie dopuszcza licencji', () => {
      const report = evaluateLicenses([pkg('other', 'MPL-2.0')], ALLOWED_LICENSES, [mplException]);
      expect(report.errors).toHaveLength(1);
      expect(report.unusedExceptions).toEqual([mplException]);
    });

    it('wyjątek dla pakietu o dozwolonej licencji jest zgłaszany jako nieużywany', () => {
      const exception: LicenseException = { name: 'react', license: 'MIT', reason: 'Zbędny wpis (test).' };
      const report = evaluateLicenses([pkg('react', 'MIT')], ALLOWED_LICENSES, [exception]);
      expect(report.excepted).toEqual([]);
      expect(report.unusedExceptions).toEqual([exception]);
    });
  });
});

describe('parsePnpmLicenses', () => {
  it('spłaszcza grupy z `pnpm licenses list --json`', () => {
    const output = {
      MIT: [
        { name: 'react', versions: ['19.3.1'], paths: ['/x'], license: 'MIT' },
        { name: 'clsx', versions: ['2.1.1'], paths: ['/y'], license: 'MIT', author: 'Luke Edwards' },
      ],
      Unknown: [{ name: 'local-pkg', versions: [null], paths: ['/z'], license: 'Unknown' }],
      'MIT OR Apache-2.0': [{ name: 'dual', versions: ['1.0.0', '2.0.0'] }],
    };
    expect(parsePnpmLicenses(output)).toEqual([
      { name: 'react', versions: ['19.3.1'], license: 'MIT' },
      { name: 'clsx', versions: ['2.1.1'], license: 'MIT' },
      { name: 'local-pkg', versions: [], license: 'Unknown' },
      { name: 'dual', versions: ['1.0.0', '2.0.0'], license: 'MIT OR Apache-2.0' },
    ]);
  });

  // Każdy przypadek w osobnej tablicy — it.each rozkłada tablice na argumenty, więc `[]` zniknęłoby.
  it.each<[unknown]>([[null], [[]], ['MIT'], [{ MIT: 'react' }], [{ MIT: [{ versions: ['1.0.0'] }] }]])(
    'odrzuca nieoczekiwany format: %j',
    (output) => {
      expect(() => parsePnpmLicenses(output)).toThrow(/nieoczekiwany wynik/);
    },
  );
});

describe('parseLicenseExceptions', () => {
  it('wczytuje poprawne wpisy i ignoruje komentarz', () => {
    const data = {
      $comment: 'opis',
      exceptions: [{ name: 'mpl-pkg', license: 'MPL-2.0', reason: 'Uzasadnienie.' }],
    };
    expect(parseLicenseExceptions(data)).toEqual([{ name: 'mpl-pkg', license: 'MPL-2.0', reason: 'Uzasadnienie.' }]);
  });

  it.each([
    [{}, /tablicą „exceptions”/],
    [{ exceptions: ['mpl-pkg'] }, /oczekiwano obiektu/],
    [{ exceptions: [{ license: 'MPL-2.0', reason: 'x' }] }, /brak nazwy pakietu/],
    [{ exceptions: [{ name: 'a', reason: 'x' }] }, /brak zaakceptowanej licencji/],
    [{ exceptions: [{ name: 'a', license: 'MPL-2.0', reason: '  ' }] }, /brak uzasadnienia/],
  ])('odrzuca błędny plik wyjątków: %j', (data, message) => {
    expect(() => parseLicenseExceptions(data)).toThrow(message);
  });

  it('plik wyjątków w repozytorium ma poprawną strukturę', () => {
    const data: unknown = JSON.parse(readFileSync(EXCEPTIONS_FILE, 'utf8'));
    expect(() => parseLicenseExceptions(data)).not.toThrow();
  });
});
