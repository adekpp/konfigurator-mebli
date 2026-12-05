import { describe, expect, it } from 'vitest';
import { r1aLikeProject } from '@/core/testing/fixtures';
import { createIdAllocator, numericIdValue } from './ids';
import { formatIssuePath, type LayoutNode, type Project, SCHEMA_VERSION } from './schema';
import { formatIssues, parseProject } from './validate';

// biome-ignore lint/suspicious/noExplicitAny: testy celowo psują dane „z pliku”, które mogą mieć dowolny kształt
type Loose = any;

/** Kopia projektu wzorcowego zmieniona przez `mutate`. */
function broken(mutate: (p: Loose) => void): unknown {
  const p = JSON.parse(JSON.stringify(r1aLikeProject()));
  mutate(p);
  return p;
}

function issuesOf(input: unknown): string[] {
  const result = parseProject(input);
  if (result.ok) throw new Error('oczekiwano błędu walidacji');
  return formatIssues(result.issues);
}

const ROOT = 'units[0].bodies[0].tiers[0].interior';

describe('schemat projektu — poprawne projekty', () => {
  it('projekt jak R1a przechodzi walidację', () => {
    const result = parseProject(r1aLikeProject());
    expect(result.ok ? [] : formatIssues(result.issues)).toEqual([]);
  });

  it('przechodzi przez JSON bez zmian', () => {
    const original = r1aLikeProject();
    const result = parseProject(JSON.parse(JSON.stringify(original)));
    expect(result.ok && result.value).toStrictEqual(original);
  });
});

describe('schemat projektu — błędy z czytelną ścieżką', () => {
  it.each<[string, (p: Loose) => void, string]>([
    ['brak pola', (p) => delete p.units[0].dims.w, 'units[0].dims.w: Brak wymaganego pola'],
    ['wymiar poniżej granicy', (p) => (p.units[0].dims.w = 50), 'units[0].dims.w: Wartość musi być ≥ 100'],
    ['zły typ', (p) => (p.units[0].dims.h = '2300'), 'units[0].dims.h: Oczekiwano liczby, otrzymano tekst'],
    [
      'ułamek zamiast mm całkowitych',
      (p) => (p.units[0].dims.d = 650.5),
      'units[0].dims.d: Oczekiwano liczby całkowitej, otrzymano liczbę',
    ],
    ['nieznane pole', (p) => (p.units[0].color = 'biały'), 'units[0]: Nieznane pola: color'],
    [
      'zła wartość wyliczenia',
      (p) => (p.units[0].type = 'kitchen'),
      'units[0].type: Dozwolone wartości: "wardrobe", "builtIn", "shelving", "chest", "tvUnit"',
    ],
    [
      'ujemny rozmiar w podziale',
      (p) => (p.units[0].bodies[0].tiers[0].interior.children[0].sizes[1] = { mm: -5 }),
      `${ROOT}.children[0].sizes[1].mm: Wartość musi być > 0`,
    ],
    [
      'zła wersja schematu',
      (p) => (p.schemaVersion = SCHEMA_VERSION + 1),
      `schemaVersion: Dozwolone wartości: ${SCHEMA_VERSION}`,
    ],
  ])('%s', (_name, mutate, expected) => {
    expect(issuesOf(broken(mutate))).toContain(expected);
  });

  it('liczba rozmiarów musi odpowiadać liczbie dzieci', () => {
    const issues = issuesOf(broken((p) => p.units[0].bodies[0].tiers[0].interior.sizes.pop()));
    expect(issues).toEqual([`${ROOT}.sizes: Liczba rozmiarów (1) różni się od liczby dzieci (2)`]);
  });

  it('liczba dzielników = liczba dzieci − 1', () => {
    const issues = issuesOf(broken((p) => p.units[0].bodies[0].tiers[0].interior.children[1].dividers.pop()));
    expect(issues).toEqual([`${ROOT}.children[1].dividers: Liczba dzielników (3) musi wynosić 4`]);
  });

  it('identyfikatory są unikalne w całym projekcie', () => {
    const issues = issuesOf(broken((p) => (p.units[0].fronts[0].id = 'n9')));
    expect(issues).toEqual([
      `units[0].fronts[0].id: Identyfikator „n9” powtarza się (pierwsze użycie: ${ROOT}.children[0].dividers[0])`,
    ]);
  });

  it('identyfikatory n<k> są mniejsze od nextId', () => {
    const issues = issuesOf(broken((p) => (p.nextId = 21)));
    expect(issues).toEqual(['units[0].fronts[0].id: Identyfikator „n21” nie jest mniejszy od nextId (21)']);
  });

  it('kody mebli są unikalne', () => {
    const issues = issuesOf(
      broken((p) => {
        const copy = JSON.parse(JSON.stringify(p.units[0]).replace(/"n(\d+)"/g, (_m, k) => `"n${Number(k) + 100}"`));
        p.units.push(copy);
        p.nextId = 200;
      }),
    );
    expect(issues).toEqual(['units[1].code: Kod mebla „SZ1” powtarza się']);
  });

  it('półka nie może dzielić kolumn (oś x), przegroda nie może dzielić w pionie (oś y)', () => {
    const issues = issuesOf(
      broken((p) => {
        p.units[0].bodies[0].tiers[0].interior.dividers[0].kind = 'adjShelf';
        p.units[0].bodies[0].tiers[0].interior.children[1].dividers[0].kind = 'partition';
      }),
    );
    expect(issues).toContain(`${ROOT}.dividers[0].kind: Dzielnik „adjShelf” nie pasuje do podziału wzdłuż osi x`);
    expect(issues).toContain(
      `${ROOT}.children[1].dividers[0].kind: Dzielnik „partition” nie pasuje do podziału wzdłuż osi y`,
    );
  });

  it('kotwica zakładki tylko w głównym podziale kolumn', () => {
    const nested = issuesOf(
      broken(
        (p) =>
          (p.units[0].bodies[0].tiers[0].interior.children[1].dividers[0].anchor = { to: 'slidingOverlap', index: 1 }),
      ),
    );
    expect(nested).toEqual([
      `${ROOT}.children[1].dividers[0].anchor: Kotwica zakładki jest dozwolona tylko dla przegrody w głównym podziale kolumn poziomu bryły`,
    ]);
  });

  it('drzwi przesuwne w korpusie wskazują istniejący poziom, jeden komplet na każdą stronę poziomu', () => {
    expect(issuesOf(broken((p) => delete p.units[0].fronts[0].tierId))).toEqual([
      'units[0].fronts[0].tierId: Drzwi przesuwne w korpusie muszą wskazywać poziom bryły (tierId)',
    ]);
    expect(issuesOf(broken((p) => (p.units[0].fronts[0].tierId = 'n99')))).toEqual([
      'units[0].fronts[0].tierId: Poziom „n99” nie istnieje w tym meblu',
    ]);
    expect(
      issuesOf(broken((p) => p.units[0].fronts.push({ ...p.units[0].fronts[0], id: 'n0', side: 'front' }))),
    ).toEqual(['units[0].fronts[1].tierId: Poziom „n3” ma już drzwi przesuwne po tej stronie']);
  });

  it('odrzuca tylne drzwi z plecami przy imporcie projektu', () => {
    expect(issuesOf(broken((p) => (p.units[0].fronts[0].side = 'rear')))).toEqual([
      'units[0].fronts[0].side: Drzwi z tyłu wymagają szafy wolnostojącej bez pleców',
    ]);
  });

  it('front uchylny zakrywa istniejący węzeł', () => {
    const issues = issuesOf(
      broken((p) =>
        p.units[0].fronts.push({
          kind: 'hinged',
          id: 'n0',
          covers: 'n404',
          leaves: 1,
          style: 'overlay',
          hingeSystemId: 'test-zawias',
        }),
      ),
    );
    expect(issues).toEqual(['units[0].fronts[1].covers: Węzeł „n404” nie istnieje w tym meblu']);
  });

  it('ogranicza głębokość drzewa podziałów', () => {
    const ids = createIdAllocator(1);
    let node: LayoutNode = { kind: 'cell', id: ids.next() };
    for (let i = 0; i < 13; i++) {
      node = {
        kind: 'split',
        id: ids.next(),
        axis: i % 2 === 0 ? 'x' : 'y',
        children: [node, { kind: 'cell', id: ids.next() }],
        sizes: [{ flex: 1 }, { flex: 1 }],
        dividers: [{ id: ids.next(), kind: 'virtual' }],
      };
    }
    const project: Project = r1aLikeProject();
    const unit = project.units[0];
    const body = unit?.bodies[0];
    const tier = body?.tiers[0];
    if (!unit || !body || !tier) throw new Error('brak danych wzorca');
    tier.interior = node;
    unit.fronts = [];
    project.nextId = ids.nextId;
    expect(issuesOf(project).some((i) => i.includes('Drzewo podziałów jest zbyt głębokie'))).toBe(true);
  });
});

describe('identyfikatory i ścieżki', () => {
  it('alokator jest deterministyczny', () => {
    const ids = createIdAllocator(5);
    expect([ids.next(), ids.next()]).toEqual(['n5', 'n6']);
    expect(ids.nextId).toBe(7);
  });

  it.each([
    ['n0', 0],
    ['n17', 17],
    ['n017', null],
    ['x1', null],
    ['n', null],
    ['n1a', null],
  ] as const)('numericIdValue(%s) = %s', (id, expected) => {
    expect(numericIdValue(id)).toBe(expected);
  });

  it('formatIssuePath łączy klucze i indeksy', () => {
    expect(formatIssuePath(['units', 0, 'bodies', 1, 'width'])).toBe('units[0].bodies[1].width');
    expect(formatIssuePath([])).toBe('');
  });
});
