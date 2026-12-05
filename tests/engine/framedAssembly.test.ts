import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decodeProjectFile } from '@/core/model/file';
import type { Filling, LayoutNode } from '@/core/model/schema';
import { assemblyManualData } from '@/export/assemblyManualData';
import { presets } from '@/state/presets';
import modular from '../../fixtures/projects/M5-korpusy-2x2.json';

function wardrobe(count: number) {
  const project = structuredClone(presets.empty);
  const unit = project.units[0],
    tier = unit?.bodies[0]?.tiers[0];
  if (!unit || !tier) throw Error('Brak korpusu wzorca.');
  const types: Filling['kind'][][] = [['board', 'mirror', 'glass'], ['mirror'], ['board'], ['glass', 'glass']];
  unit.fronts = [
    {
      kind: 'sliding',
      id: 'rama',
      tierId: tier.id,
      mount: 'inCarcass',
      systemId: 'laguna-rama-gama',
      leafCount: count,
      softClose: false,
      leaves: types.slice(0, count).map((parts, leaf) => ({
        fillings: parts.map((kind, i) => ({ kind, id: `pole-${leaf}-${i}`, height: { flex: 1 } })),
      })),
    },
  ];
  return project;
}

describe('montaż ramy Laguna RAMA/GAMA', () => {
  it('ustawia ramę tylnego zestawu licem na zewnątrz i opisuje boki z perspektywy montażu', () => {
    const project = wardrobe(2);
    const unit = project.units[0];
    const rear = unit?.fronts[0];
    if (!unit || rear?.kind !== 'sliding') throw Error('Brak korpusu wzorca.');
    rear.side = 'rear';
    unit.fronts.unshift({ ...rear, side: 'front', id: 'gemini', systemId: 'sevroll-gemini-18', leaves: [] });
    unit.construction.back = { kind: 'none' };
    unit.construction.twoSidedMounting = 'Mocowanie i stężenia z uzgodnionego projektu wykonawcy.';
    const result = build(project, defaultCatalog);
    expect(result.assemblyPlan.blockers).toEqual([]);
    const layout = result.sliding.find(({ frontId }) => frontId === rear.id);
    if (!layout) throw Error('Brak tylnego zestawu RAMA/GAMA.');
    const prefix = `${layout.partPrefix}/SK1-`;
    const frame = result.assemblyPlan.steps.find(
      ({ titleKey, parts }) => titleKey === 'assembly.frameStart' && parts.some(({ key }) => key.startsWith(prefix)),
    );
    expect(frame?.camera.view).toBe('rear');
    expect(frame?.parts).toEqual(
      expect.arrayContaining([
        { key: `${prefix}PRF:L`, state: 'new' },
        { key: `${prefix}PRF:R`, state: 'context' },
      ]),
    );
    const track = result.assemblyPlan.steps.find(
      ({ titleKey, parts }) =>
        titleKey === 'assembly.track' && parts.some(({ key }) => key === `${layout.partPrefix}/TG`),
    );
    expect(track?.camera.view).toBe('rear');
    expect(track?.instruction).toContain('zewnętrznej krawędzi tylnego otworu szafy');
    const hang = result.assemblyPlan.steps.find(
      ({ action, parts }) => action === 'hang' && parts.some(({ key }) => key.startsWith(prefix)),
    );
    expect(hang?.camera.view).toBe('rear');
  });

  it('łączy Lagunę na nadstawce ze skrzydłami Gemini i szufladą GTV w dolnych korpusach', () => {
    const parsed = decodeProjectFile(modular);
    if (!parsed.ok) throw Error('Błąd wzorca modułowej szafy');
    const project = parsed.project;
    const unit = project.units[0];
    const front = unit?.fronts.find((f) => f.kind === 'sliding' && f.tierId === 'pg');
    const base = unit?.bodies[1]?.tiers[0];
    if (front?.kind !== 'sliding' || base?.interior.kind !== 'cell') throw Error('Brak nadstawki lub dolnego korpusu');
    front.systemId = 'laguna-rama-gama';
    front.leaves = [
      {
        fillings: [
          { id: 'm95-a', kind: 'board', height: { flex: 1 } },
          { id: 'm95-b', kind: 'mirror', height: { flex: 1 } },
        ],
      },
      { fillings: [{ id: 'm95-c', kind: 'glass', height: { flex: 1 } }] },
    ];
    const drawerCell: LayoutNode = {
      kind: 'cell',
      id: 'komora-95',
      insert: {
        id: 'szuflady-95',
        kind: 'drawers',
        systemId: 'gtv-h45-prestige',
        nl: 'auto',
        spacer: 'auto',
        placement: 'internal',
        items: [{ id: 'szuflada-95', height: { mm: 200 } }],
      },
    };
    base.interior = {
      kind: 'split',
      id: 'podzial-95',
      axis: 'x',
      sizes: [{ flex: 1 }, { flex: 1 }],
      dividers: [{ id: 'przegroda-95', kind: 'partition' }],
      children: [drawerCell, base.interior],
    };
    const design = build(project, defaultCatalog);
    expect(design.assemblyPlan.blockers).toEqual([]);
    const { steps } = design.assemblyPlan;
    const upper = design.modules.find((m) => m.tierId === 'pg');
    if (!upper) throw Error('Brak górnego korpusu');
    const upperPrefix = `${upper.partPrefix}/`;
    const framed = steps.filter((s) => s.titleKey.startsWith('assembly.frame'));
    expect(framed).toHaveLength(10);
    expect(
      framed.every(
        (s) => s.title.startsWith('SZ1-B2-K2 · Skrzydło') && s.parts.every((p) => p.key.startsWith(upperPrefix)),
      ),
    ).toBe(true);
    const lastSeat = steps.findLastIndex((s) => s.titleKey === 'assembly.seatUpper');
    expect(lastSeat).toBeGreaterThan(-1);
    expect(lastSeat).toBeLessThan(steps.findIndex((s) => s.titleKey === 'assembly.frameStart'));
    const track = steps.find(
      (s) => s.titleKey === 'assembly.track' && s.parts.some((p) => p.state === 'new' && p.key.startsWith(upperPrefix)),
    );
    expect(track?.parts.filter((p) => p.state === 'context')).toEqual([
      { state: 'context', key: `${upper.partPrefix}/top` },
    ]);
    expect(steps.some((s) => s.titleKey === 'assembly.assembleLeaf' && s.title.startsWith('SZ1-B1 · '))).toBe(true);
    expect(steps.filter((s) => s.titleKey === 'assembly.drawerInsert')).toHaveLength(1);
    const glazing = design.sliding.flatMap((f) =>
      f.leaves.flatMap((l) => l.fillings.filter((g) => g.kind !== 'board')),
    );
    expect(steps.flatMap((s) => s.parts.filter((p) => p.state === 'new').map((p) => p.key)).toSorted()).toEqual(
      [...design.panels, ...design.linear, ...glazing].map((p) => p.key).toSorted(),
    );
    const hardware = new Map<string, number>();
    for (const step of steps)
      for (const item of step.hardware) hardware.set(item.itemId, (hardware.get(item.itemId) ?? 0) + item.qty);
    expect(hardware).toEqual(new Map(design.bom.hardware.map((row) => [row.itemId, row.qty])));
  });
  it.each([2, 3, 4])('przypisuje każdą taflę, profil i okucie dla %i skrzydeł', (count) => {
    const project = wardrobe(count);
    const design = build(project, defaultCatalog);
    expect(design.assemblyPlan.blockers).toEqual([]);
    const front = design.sliding[0];
    if (!front) throw Error('Brak obliczonych drzwi');
    const sheets = front.leaves.flatMap((l) => l.fillings.filter((f) => f.kind !== 'board'));
    const newParts = design.assemblyPlan.steps.flatMap((s) =>
      s.parts.filter((p) => p.state === 'new').map((p) => p.key),
    );
    const expected = [...design.panels, ...design.linear, ...sheets].map((p) => p.key).toSorted();
    expect(newParts.toSorted()).toEqual(expected);
    const data = assemblyManualData(project, design, defaultCatalog);
    expect(data.parts.map((p) => p.key).toSorted()).toEqual(expected);
    for (const sheet of sheets) {
      expect(data.parts.find((p) => p.key === sheet.key)).toMatchObject({
        name: defaultCatalog.glass(sheet.materialId)?.name,
        label: design.partLabels[sheet.key],
        width: sheet.width,
        length: sheet.height,
      });
    }
    const bom = new Map(design.bom.hardware.map((row) => [row.itemId, row.qty]));
    const used = new Map<string, number>();
    for (const s of data.steps) for (const h of s.hardware) used.set(h.itemId, (used.get(h.itemId) ?? 0) + h.qty);
    expect(used).toEqual(bom);
    for (const [index, leaf] of front.leaves.entries()) {
      const prefix = `${front.partPrefix}/SK${index + 1}-`;
      const steps = data.steps.filter((s) => s.phase === 'P2' && s.parts.some((p) => p.key.startsWith(prefix)));
      const sequence = leaf.fillings.flatMap((_, i) =>
        i === 0 ? ['assembly.frameFilling'] : ['assembly.frameDivider', 'assembly.frameFilling'],
      );
      expect(steps.map((s) => s.titleKey)).toEqual([
        'assembly.frameStart',
        ...sequence,
        'assembly.frameClose',
        'assembly.frameGuides',
      ]);
      expect(steps.every((s) => s.parts.every((p) => p.key.startsWith(prefix)))).toBe(true);
      expect(steps[0]?.hardware).toMatchObject([{ itemId: 'laguna-rama-okucia', qty: 1 }]);
      expect(steps.at(-1)?.instruction).toContain('65 mm');
      expect(steps.at(-1)?.instruction).toContain('50 kg');
      const inserts = steps.filter((s) => s.titleKey === 'assembly.frameFilling');
      expect(inserts.flatMap((s) => s.parts.filter((p) => p.state === 'new').map((p) => p.key))).toEqual(
        leaf.fillings.map((f) => f.key),
      );
      leaf.fillings.forEach((f, i) => {
        const step = inserts[i];
        if (f.kind === 'board') expect(step?.hardware).toEqual([]);
        else expect(step?.hardware).toMatchObject([{ itemId: 'laguna-rama-kliny-szklo', qty: 1, joints: [[f.key]] }]);
      });
      const hung = data.steps.find((s) => s.action === 'hang' && s.parts.some((p) => p.key.startsWith(prefix)));
      expect(hung?.parts.map((p) => p.key)).toEqual(expect.arrayContaining(leaf.fillings.map((f) => f.key)));
    }
    const channels = data.steps
      .filter((s) => s.action === 'hang')
      .map((s) => front.leaves.find((l) => s.parts.some((p) => p.key === l.fillingKey))?.channel);
    expect(channels).toEqual(channels.toSorted());
    expect(data.steps.find((s) => s.titleKey === 'assembly.adjustLeaf')?.tools).toContain('hex4');
  });
  it('umieszcza klin do płyty 16 mm dokładnie przy osadzeniu tej płyty', () => {
    const project = wardrobe(2);
    const front = project.units[0]?.fronts[0];
    const board = front?.kind === 'sliding' && front.leaves[0]?.fillings[0];
    if (!board) throw Error('Brak dolnej płyty');
    board.materialId = 'kronospan-8685-sm-16';
    const result = build(project, defaultCatalog);
    expect(result.assemblyPlan.blockers).toEqual([]);
    const key = result.sliding[0]?.leaves[0]?.fillings[0]?.key;
    const steps = result.assemblyPlan.steps.filter((s) => s.hardware.some((h) => h.itemId === 'laguna-rama-kliny-16'));
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({
      titleKey: 'assembly.frameFilling',
      parts: expect.arrayContaining([{ key, state: 'new' }]),
      hardware: [{ itemId: 'laguna-rama-kliny-16', qty: 1, joints: [[key]] }],
    });
    expect(steps[0]?.instruction).toContain('klin do płyty 16 mm');
  });
  it('blokuje nierozwiązane wypełnienie przed wygenerowaniem instrukcji do realizacji', () => {
    const p = wardrobe(2);
    const front = p.units[0]?.fronts[0];
    const filling = front?.kind === 'sliding' && front.leaves[1]?.fillings[0];
    if (!filling) throw Error('Brak testowego lustra');
    filling.materialId = 'brakujace-lustro';
    const result = build(p, defaultCatalog);
    expect(result.assemblyPlan.steps).toEqual([]);
    expect(result.assemblyPlan.blockers).toMatchObject([
      { reason: 'buildError', diagnosticKeys: expect.arrayContaining(['sliding.frameMaterial']) },
    ]);
    expect(() => assemblyManualData(p, result, defaultCatalog)).toThrow(/Skrzydło 2, wypełnienie 1.+brakujace-lustro/u);
  });
});
