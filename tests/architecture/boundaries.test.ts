/**
 * Test granic architektury (ADR 0002, plan: „Struktura repozytorium i granice zależności”).
 *
 * Uzupełnia referencje projektów TS (czyste moduły bez typów DOM) i reguły Biome:
 * sprawdza kierunek importów między strefami, pakiety dozwolone w czystych modułach
 * oraz brak losowości i zegara (rdzeń musi być deterministyczny).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = join(ROOT, 'src');

type Zone =
  | 'core'
  | 'catalog'
  | 'nesting'
  | 'i18n'
  | 'drawings'
  | 'renderScene'
  | 'renderThree'
  | 'export'
  | 'workers'
  | 'persistence'
  | 'state'
  | 'ui';

/** Kolejność ma znaczenie: dłuższe ścieżki przed krótszymi. */
const ZONE_DIRS: ReadonlyArray<readonly [string, Zone]> = [
  ['render/scene', 'renderScene'],
  ['render/three', 'renderThree'],
  ['core', 'core'],
  ['catalog', 'catalog'],
  ['nesting', 'nesting'],
  ['i18n', 'i18n'],
  ['drawings', 'drawings'],
  ['export', 'export'],
  ['workers', 'workers'],
  ['persistence', 'persistence'],
  ['state', 'state'],
  ['ui', 'ui'],
];

const PURE_ZONES: ReadonlySet<Zone> = new Set(['core', 'catalog', 'nesting', 'i18n', 'drawings', 'renderScene']);

/** Dozwolone strefy docelowe importów (kierunek zależności z planu). `ui` może wszystko. */
const ALLOWED_ZONES: Record<Zone, ReadonlySet<Zone> | 'any'> = {
  core: new Set(['core']),
  catalog: new Set(['core', 'catalog']),
  nesting: new Set(['core', 'nesting']),
  i18n: new Set(['core', 'catalog', 'i18n']),
  drawings: new Set(['core', 'catalog', 'i18n', 'drawings']),
  renderScene: new Set(['core', 'catalog', 'i18n', 'renderScene']),
  renderThree: new Set(['core', 'catalog', 'i18n', 'renderScene', 'renderThree']),
  export: new Set(['core', 'catalog', 'nesting', 'i18n', 'drawings', 'export']),
  workers: new Set(['core', 'catalog', 'nesting', 'i18n', 'drawings', 'export', 'workers']),
  persistence: new Set(['core', 'catalog', 'i18n', 'persistence']),
  state: new Set(['core', 'catalog', 'i18n', 'state']),
  ui: 'any',
};

/** Pakiety zewnętrzne dozwolone w czystych modułach. */
const PURE_PACKAGES: ReadonlySet<string> = new Set(['zod']);

/** API niedeterministyczne zakazane w czystych modułach. */
const NONDETERMINISTIC: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bMath\.random\s*\(/, 'Math.random()'],
  [/\bDate\.now\s*\(/, 'Date.now()'],
  [/\bnew\s+Date\b/, 'new Date'],
  [/\bperformance\.now\s*\(/, 'performance.now()'],
  [/\bcrypto\.(?:randomUUID|getRandomValues)\b/, 'crypto (losowość)'],
];

function zoneOf(absPath: string): Zone | null {
  const rel = relative(SRC, absPath).split('\\').join('/');
  if (rel.startsWith('..')) return null;
  for (const [dir, zone] of ZONE_DIRS) {
    if (rel === dir || rel.startsWith(`${dir}/`)) return zone;
  }
  // Pliki bezpośrednio w src/ (main.tsx) należą do warstwy aplikacji.
  return 'ui';
}

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

function importSpecifiers(code: string): string[] {
  const specs: string[] = [];
  const patterns = [
    /\bfrom\s+['"]([^'"]+)['"]/g,
    /\bimport\s+['"]([^'"]+)['"]/g,
    /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const re of patterns) {
    for (const m of code.matchAll(re)) {
      if (m[1]) specs.push(m[1]);
    }
  }
  return specs;
}

function packageName(spec: string): string {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? spec);
}

/** Sprawdza jeden plik; zwraca listę naruszeń (pusta = OK). */
function checkFile(absPath: string, code: string): string[] {
  const zone = zoneOf(absPath);
  if (!zone) return [];
  const violations: string[] = [];
  const rel = relative(ROOT, absPath).split('\\').join('/');
  const clean = stripComments(code);
  const allowed = ALLOWED_ZONES[zone];

  for (const spec of importSpecifiers(clean)) {
    let target: Zone | null = null;
    if (spec.startsWith('@/')) {
      target = zoneOf(join(SRC, spec.slice(2)));
    } else if (spec.startsWith('.')) {
      target = zoneOf(resolve(dirname(absPath), spec));
    } else if (PURE_ZONES.has(zone)) {
      if (spec.startsWith('node:')) {
        violations.push(`${rel}: moduł czysty importuje API Node „${spec}”`);
      } else if (!PURE_PACKAGES.has(packageName(spec))) {
        violations.push(`${rel}: moduł czysty importuje niedozwolony pakiet „${spec}”`);
      }
      continue;
    } else {
      continue;
    }
    if (target && allowed !== 'any' && !allowed.has(target)) {
      violations.push(`${rel}: strefa „${zone}” nie może importować strefy „${target}” („${spec}”)`);
    }
  }

  if (PURE_ZONES.has(zone)) {
    for (const [re, label] of NONDETERMINISTIC) {
      if (re.test(clean)) violations.push(`${rel}: moduł czysty używa ${label}`);
    }
  }
  return violations;
}

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('granice architektury', () => {
  it('pliki źródłowe respektują kierunek importów i czystość modułów', () => {
    const files = listSourceFiles(SRC);
    expect(files.length).toBeGreaterThan(0);
    const violations = files.flatMap((f) => checkFile(f, readFileSync(f, 'utf8')));
    expect(violations).toEqual([]);
  });

  describe('samotest: checker wykrywa naruszenia', () => {
    const core = join(SRC, 'core', 'x.ts');
    const catalog = join(SRC, 'catalog', 'x.ts');
    const ui = join(SRC, 'ui', 'x.tsx');

    it.each([
      [core, "import { useState } from 'react';", 'niedozwolony pakiet'],
      [core, "import { x } from '@/catalog/boards';", 'nie może importować strefy „catalog”'],
      [core, "import { x } from '../state/store';", 'nie może importować strefy „state”'],
      [core, "import { readFileSync } from 'node:fs';", 'API Node'],
      [core, 'const id = Math.random();', 'Math.random()'],
      [core, 'const t = Date.now();', 'Date.now()'],
      [catalog, "export * from '@/ui/App';", 'nie może importować strefy „ui”'],
    ])('%s: %s', (file, code, fragment) => {
      const v = checkFile(file, code);
      expect(v.join('\n')).toContain(fragment);
    });

    it.each([
      [core, "import { z } from 'zod';"],
      [catalog, "import type { Board } from '@/core/catalog/types';"],
      [ui, "import { useState } from 'react';\nimport { build } from '@/core/engine/build';"],
      [core, '// Math.random() w komentarzu nie jest naruszeniem\nexport const a = 1;'],
    ])('%s: dozwolone — %s', (file, code) => {
      expect(checkFile(file, code)).toEqual([]);
    });
  });
});
