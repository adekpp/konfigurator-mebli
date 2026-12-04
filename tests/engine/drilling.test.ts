import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { createPanel } from '@/core/engine/parts/panel';
import type { Hole, Panel } from '@/core/engine/types';
import type { PanelFace } from '@/core/geometry/panelFrame';
import { drillingDocuments } from '@/drawings/drilling';
import { drillingFaces } from '@/drawings/drillingFaces';
import { presets } from '@/state/presets';

const size = { l: 360, w: 230, t: 18 };
const base: Hole = { kind: 'hole', face: 'A', x: 25, y: 62, z: 18, dia: 5, depth: 12, by: 'diy', purpose: 'shelfPin' };
const panel = createPanel({
  key: 'p',
  role: 'partition',
  boardId: 'plyta-wiorowa-18-biala',
  ...size,
  min: { x: 0, y: 0, z: 0 },
});
const source = build(presets.r1a, defaultCatalog);

describe('rzuty wierceń', () => {
  it('pokazuje fizyczny widok każdej strony, liczony od lewego dolnego narożnika', () => {
    const cases: {
      face: PanelFace;
      point: [number, number, number];
      view: [number, number];
      edges: string[];
      bounds: number[];
    }[] = [
      { face: 'A', point: [25, 62, 18], view: [25, 62], edges: ['S1', 'S2', 'D1', 'D2'], bounds: [360, 230] },
      { face: 'B', point: [25, 62, 0], view: [335, 62], edges: ['S2', 'S1', 'D1', 'D2'], bounds: [360, 230] },
      { face: 'D1', point: [25, 0, 7], view: [25, 7], edges: ['S1', 'S2', 'B', 'A'], bounds: [360, 18] },
      { face: 'D2', point: [25, 230, 7], view: [335, 7], edges: ['S2', 'S1', 'B', 'A'], bounds: [360, 18] },
      { face: 'S1', point: [0, 62, 7], view: [168, 7], edges: ['D2', 'D1', 'B', 'A'], bounds: [230, 18] },
      { face: 'S2', point: [360, 62, 7], view: [62, 7], edges: ['D1', 'D2', 'B', 'A'], bounds: [230, 18] },
    ];
    const ops = cases.map(({ face, point: [x, y, z] }) => ({ ...base, face, x, y, z }));
    const faces = drillingFaces(size, ops.toReversed());
    cases.forEach(({ face, view, edges, bounds }, index) => {
      const actual = faces.find((item) => item.face === face);
      expect(actual).toMatchObject({
        width: bounds[0],
        height: bounds[1],
        left: edges[0],
        right: edges[1],
        bottom: edges[2],
        top: edges[3],
        holes: [{ number: index + 1, u: view[0], v: view[1] }],
      });
    });
  });

  it('scala tylko rzeczywiste rzędy System 32 z jednakowymi parametrami i wykonawcą', () => {
    const holes: Hole[] = [10, 42, 74, 106, 170].map((x) => ({ ...base, x }));
    holes.push({ ...base, x: 138, by: 'service' }, { ...base, x: 202, depth: 10 });
    const face = drillingFaces(size, holes.toReversed())[0];
    expect(face?.rows32).toEqual([{ axis: 'u', pitch: 32, numbers: [1, 2, 3, 4] }]);
    expect(face?.holes).toHaveLength(7);
    expect(face?.holes[4]).toMatchObject({ number: 5, by: 'service' });
  });
});

describe('karty formatek i fizyczne wzory szablonów', () => {
  it('współdzieli wzór tylko przy tych samych współrzędnych, stronach, parametrach i rodzaju pracy', () => {
    const second: Hole = {
      ...base,
      x: 28,
      y: 80,
      dia: 7,
      depth: 'through',
      cb: { dia: 10, depth: 2 },
      purpose: 'confirmat',
    };
    const make = (key: string, machining: Hole[]): Panel => ({
      ...panel,
      key,
      machining,
      edges: { S1: 'abs-22x2-bialy' },
    });
    const panels = [
      make('bez-otworow', []),
      make('wzor', [base, second]),
      make('duplikat', [second, base]),
      make('odbity', [{ ...base, x: size.l - base.x }, second]),
      make('druga-strona', [{ ...base, face: 'B', z: 0 }, second]),
      make('usluga', [base, { ...second, by: 'service' }]),
      make('inne-poglebienie', [base, { ...second, cb: { dia: 10 } }]),
    ];
    const design = {
      ...source,
      panels,
      partLabels: Object.fromEntries(panels.map((p, index) => [p.key, `P${index + 1}`])),
    };
    const docs = drillingDocuments(design, defaultCatalog, 'Szafa');
    expect(docs.cards).toHaveLength(7);
    expect(docs.patterns).toHaveLength(6);
    expect(docs.cards[1]?.pattern).toBe(docs.cards[2]?.pattern);
    expect(docs.cards[0]?.pattern.faces.every((face) => face.holes.length === 0)).toBe(true);
    const scoped = drillingDocuments(design, defaultCatalog, 'Szafa', 'duplikat');
    expect(scoped.projectName).toBe('Szafa');
    expect(scoped.patterns).toHaveLength(1);
    expect(scoped.cards[0]).toMatchObject({
      key: 'duplikat',
      label: 'P3',
      edges: { S1: { id: 'abs-22x2-bialy' }, S2: null },
      pattern: { id: docs.cards[2]?.pattern.id, labels: ['P3'] },
    });
    expect(scoped.cards[0]?.pattern.faces[0]?.holes[1]).toMatchObject({
      number: 2,
      purposeName: 'Konfirmat',
      tool: 'Wiertło Ø7 mm, pogłębiacz Ø10 mm',
      depth: 'through',
      cb: { dia: 10, depth: 2 },
    });
    expect(drillingDocuments(design, defaultCatalog, 'Szafa', 'brak').cards).toEqual([]);
  });

  it.each([presets.r1a, presets.r1b])('obejmuje każdą formatkę projektu i wszystkie obróbki', (project) => {
    const result = build(project, defaultCatalog);
    const docs = drillingDocuments(result, defaultCatalog, project.name);
    expect(docs.cards.map((card) => card.key)).toEqual(result.panels.map((p) => p.key));
    expect(docs.cards.find((card) => card.label === 'SZ1-BL')?.reference).toContain(
      'D1 jest z przodu, S1 u góry, a lico A po prawej',
    );
    expect(docs.cards.find((card) => card.label === 'SZ1-BP')?.reference).toContain(
      'D1 jest z przodu, S1 u dołu, a lico A po lewej',
    );
    const actualHoles = docs.cards.flatMap(({ pattern }) => pattern.faces.flatMap(({ holes }) => holes));
    expect(actualHoles.length).toBe(result.machining.reduce((sum, item) => sum + item.operations.length, 0));
    expect(docs.warnings.join(' ')).toContain('System 32');
    expect(docs.warnings.join(' ')).toContain('konfirmat');
    expect(docs.warnings.join(' ')).not.toContain('Gemini');
  });
});
