import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { applyCommand } from '@/core/edit/apply';
import { build } from '@/core/engine/build';
import { canDrill } from '@/core/engine/joints/holes';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { boxesInterpenetrate } from '@/core/geometry/vec';
import { decodeProjectJson } from '@/core/model/file';
import { parseProject } from '@/core/model/validate';

const file = new URL('../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url);
const fixture = decodeProjectJson(readFileSync(file, 'utf8'));
if (!fixture.ok || !fixture.project.units[0]) throw new Error('Brak sprawnego wzorca R1a');

const original = fixture.project;
const unitId = fixture.project.units[0].id;
const originalKeys = build(original, defaultCatalog)
  .panels.map(({ key }) => key)
  .sort();

it('zachowuje wspólny wynik geometrii, listy i BOM po sekwencjach edycji R1a oraz po JSON', () => {
  const dims = fc.record({
    w: fc.integer({ min: 1200, max: 1900 }),
    h: fc.integer({ min: 2000, max: 2450 }),
    d: fc.integer({ min: 600, max: 740 }),
  });
  fc.assert(
    fc.property(fc.array(dims, { minLength: 1, maxLength: 4 }), (resizes) => {
      let project = original;
      for (const dimensions of resizes) {
        const edit = applyCommand(project, { type: 'setUnitDims', unitId, dims: dimensions });
        if (!edit.ok) throw new Error('Edycja wymiarów wzorca nie powiodła się');
        project = edit.project;

        const result = build(project, defaultCatalog);
        const decoded = parseProject(JSON.parse(JSON.stringify(project)));
        if (!decoded.ok) throw new Error('Zapis nie odtworzył projektu');
        expect(build(decoded.value, defaultCatalog)).toEqual(result);

        const keys = result.panels.map(({ key }) => key).sort();
        expect(keys).toEqual(originalKeys);
        const boxes = result.panels.map((panel) => panelWorldBox(panel.placement, panel));
        for (const [index, box] of boxes.entries()) {
          expect(boxes.slice(index + 1).some((other) => boxesInterpenetrate(box, other))).toBe(false);
        }
        for (const panel of result.panels) {
          for (const [index, hole] of panel.machining.entries()) {
            expect(canDrill(panel, hole, panel.machining.slice(0, index)), panel.key).toBe(true);
          }
        }

        const { cutList, bom } = result;
        expect(cutList.flatMap(({ partKeys }) => partKeys).sort()).toEqual(keys);
        expect(cutList.reduce((sum, { qty }) => sum + qty, 0)).toBe(keys.length);
        expect(bom.hardware.reduce((sum, { qty }) => sum + qty, 0)).toBe(result.hardware.length);
        expect(bom.linear.flatMap(({ cuts }) => cuts.map(({ partKey }) => partKey)).sort()).toEqual(
          result.linear.map(({ key }) => key).sort(),
        );
      }
    }),
    { numRuns: 35 },
  );
});
