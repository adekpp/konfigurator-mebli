import { readFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decodeProjectJson } from '@/core/model/file';
import { universalCsv } from '@/core/outputs/exporters/universalCsv';
import { buildFrontView } from '@/drawings/frontView';
import { toSvgString } from '@/drawings/svg';
import { frontDrawingInput } from '@/ui/drawings/frontDrawingInput';
import { expectGolden } from './harness';

const EXPORTED_AT = '2026-12-04T00:00:00.000Z';

describe.each([
  ['R1a', 'R1a-szafa-przesuwna-2s.json'],
  ['R1b', 'R1b-szafa-przesuwna-3s.json'],
  ['R2', 'R2-bryly-z-szufladami.json'],
  ['R3', 'R3-szafa-uchylna.json'],
  ['R5', 'R5-regal.json'],
  ['R6', 'R6-komoda.json'],
  ['R7', 'R7-rtv.json'],
])('wyniki złote %s', (fixture, file) => {
  const raw = readFileSync(new URL(`../../fixtures/projects/${file}`, import.meta.url), 'utf8');
  const decoded = decodeProjectJson(raw);
  if (!decoded.ok) throw new Error(`Nie można odczytać wzorca ${file}`);
  const { project } = decoded;
  const result = build(project, defaultCatalog);

  it.each([
    { file: 'front.svg', doors: false },
    { file: 'front-z-drzwiami.svg', doors: true },
  ])('zachowuje geometrię rzutu $file z aktualnego projektu', ({ file, doors }) => {
    const unit = project.units[0];
    if (!unit) throw new Error('Brak szafy we wzorcu.');
    const view = buildFrontView(frontDrawingInput(result, unit), doors);
    if (!view) throw new Error('Brak rzutu wzorcowej szafy.');
    expectGolden(fixture, file, toSvgString(view));
  });

  // Ręczne wymiary i bilanse podano dla każdego projektu w docs/fixtures/.
  it('zachowuje bajty listy formatek CSV', () => {
    const csv = universalCsv({
      rows: result.cutList,
      catalog: defaultCatalog,
      profile: project.cuttingService,
      projectName: project.name,
      exportedAt: EXPORTED_AT,
    });
    expectGolden(fixture, 'formatki.csv', csv);
  });

  // Zapotrzebowanie i długości: R1a/R1b, §3, §6–§8. Odcinek rączki 2700 mm pochodzi ze źródła S1, s. 1.
  it('zachowuje listę okuć, cięć i obrzeży', () => {
    expectGolden(fixture, 'okucia.json', `${JSON.stringify(result.bom, null, 2)}\n`);
  });

  // R1a/R1b, §9. Każde wystąpienie kodu zostaje zapisane, a przy wpisach katalogu pozostaje także ich ID.
  it('zachowuje poziomy, kody i liczbę wystąpień diagnostyk', () => {
    const codes = result.diagnostics
      .map(({ severity, ruleId, params }) => [severity, ruleId, ruleId === 'catalog.unverified' ? params.id : ''])
      .map((fields) => fields.join('\t').trimEnd())
      .sort();
    expectGolden(fixture, 'diagnostyki.txt', `${codes.join('\n')}\n`);
  });
});
