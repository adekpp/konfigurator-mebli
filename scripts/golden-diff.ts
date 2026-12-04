/**
 * Pokazuje różnice między wynikami złotymi (`fixtures/golden/`) a plikami `*.actual` zapisanymi przez testy.
 *
 * Użycie: pnpm golden:diff [wzorzec]     (np. pnpm golden:diff R1a)
 *
 * Skrypt niczego nie zmienia. Wzorzec aktualizuje się ręcznie, po przeglądzie różnic i porównaniu z ręcznym
 * wyliczeniem w docs/fixtures/ (CLAUDE.md, „Testy”; docs/fixtures/README.md).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../', import.meta.url));
const GOLDEN_ROOT = join(REPO, 'fixtures', 'golden');
const ACTUAL_SUFFIX = '.actual';

const fixture = process.argv[2];
if (fixture !== undefined && !/^[A-Za-z0-9_-]+$/.test(fixture)) {
  console.error(`Niedozwolona nazwa wzorca: „${fixture}”`);
  process.exit(2);
}

const searchRoot = fixture === undefined ? GOLDEN_ROOT : join(GOLDEN_ROOT, fixture);
const actualFiles = existsSync(searchRoot)
  ? readdirSync(searchRoot, { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith(ACTUAL_SUFFIX))
      .map((name) => join(searchRoot, name))
      .sort()
  : [];

if (actualFiles.length === 0) {
  console.log('Brak plików .actual — wyniki są zgodne z wzorcami (albo testy jeszcze nie były uruchomione).');
  process.exit(0);
}

for (const actualPath of actualFiles) {
  const goldenPath = actualPath.slice(0, -ACTUAL_SUFFIX.length);
  const name = relative(REPO, goldenPath).replaceAll('\\', '/');
  if (existsSync(goldenPath)) {
    console.log(`\n=== Różnica: ${name}`);
    spawnSync('git', ['--no-pager', 'diff', '--no-index', '--color=auto', '--', goldenPath, actualPath], {
      stdio: 'inherit',
    });
  } else {
    console.log(`\n=== Nowy wzorzec (brak pliku): ${name}`);
    console.log(readFileSync(actualPath, 'utf8'));
  }
}

console.log(
  `\nPlików do przeglądu: ${actualFiles.length}. Akceptacja: porównaj z docs/fixtures/, przenieś ręcznie plik .actual ` +
    'na miejsce wzorca i opisz zmianę w PR.',
);
process.exit(1);
