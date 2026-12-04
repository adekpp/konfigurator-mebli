import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { drawerPassage } from '@/core/engine/layout/drawerPassage';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { decodeProjectJson } from '@/core/model/file';
import type { Insert, Project, Size } from '@/core/model/schema';
import { drillingDocuments } from '@/drawings/drilling';
import { buildSceneModel } from '@/render/scene/buildSceneModel';

type Drawers = Extract<Insert, { kind: 'drawers' }>;

it.each([
  ['m', 84, 4],
  ['k', 116, 6],
] as const)('kompletuje metalowy TANDEMBOX %s w rzeczywistej komorze za skrzydłami', (c, backH, count) => {
  const result = design({ minShort: 80, drawers: { systemId: `blum-tandembox-antaro-${c}`, nl: 500 } });
  const d = required(result.interiors[0]?.drawers[0]);
  expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  expect(result.assemblyPlan.blockers).toEqual([]);
  expect(d.metal?.screwOffsets).toEqual([37, 261, 293]);
  const wood = result.panels.filter((p) => [d.left, d.right, d.front, d.bottom, d.back].includes(p.key));
  expect(wood.map((p) => p.role).sort()).toEqual(['drawerBack', 'drawerBottom']);
  const back = required(wood.find((p) => p.key === d.back));
  expect(back).toMatchObject({ w: backH, t: 16, l: d.boxWidth - 87, edges: {} });
  expect(back.machining.filter((h) => h.purpose === 'blumBackMark')).toHaveLength(count);
  expect(new Set(back.machining.map((h) => h.x))).toEqual(new Set([9, back.l - 9]));
  expect(new Set(back.machining.map((h) => h.y))).toEqual(new Set(c === 'm' ? [20, 52] : [22, 54, 86]));
  expect(result.linear.find((p) => p.key === d.front)).toMatchObject({
    length: d.boxWidth - 132,
    stockLength: 1036,
    itemId: 'blum-z31l1036a',
  });
  const rails = result.hardware.filter((f) => f.itemId === 'wkret-4x15-tandembox' && f.assembly.parts[0] === d.left);
  expect(rails).toHaveLength(6);
  expect(rails.slice(0, 3).map((f) => (d.metal?.runnerFront ?? 0) - f.position.z)).toEqual([37, 261, 293]);
  const positions = rails.map((f) => f.position);
  expect(result.panels.flatMap((p) => p.machining.filter((h) => h.purpose === 'blumRunnerMark'))).toHaveLength(
    2 * positions.length,
  );
  expect(result.bom.hardware.find((row) => row.itemId === `blum-378-${c}-500`)?.qty).toBe(2);
  expect(result.bom.hardware.find((row) => row.itemId === 'blum-578-500')?.qty).toBe(2);
  expect(result.bom.hardware.find((row) => row.itemId === 'wkret-4x15-tandembox')?.qty).toBe(12);
  expect(result.assemblyPlan.steps.some((s) => s.titleKey === 'assembly.metalDrawerInsert')).toBe(true);
  expect(result.assemblyPlan.steps.some((s) => s.titleKey === 'assembly.drawerBottom')).toBe(false);
  const scene = buildSceneModel(result, defaultCatalog);
  for (const key of [d.left, d.right, d.front])
    expect(scene.profiles.find((p) => p.id === key)?.surfaces[0]).toBe('metal');
});

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Brakuje elementu w wyniku budowy szuflad');
  return value;
}

it('blokuje przecinające się wkręty 578M w przeciwległych licach jednej przegrody', () => {
  const options = { both: true, doors: false, minShort: 80, drawers: { systemId: 'blum-tandembox-antaro-k', nl: 500 } };
  const opposed = design(options);
  expect(opposed.diagnostics.find((d) => d.key === 'drawer.runnerCollision')).toMatchObject({
    severity: 'error',
    targets: { nodes: ['n6', 'n8'] },
  });
  const spaced = design({ ...options, drawers: { ...options.drawers, spacer: 18 } });
  expect(spaced.diagnostics.filter((d) => d.key === 'drawer.runnerCollision')).toEqual([]);
});

it('uwzględnia ograniczenia zakładu dla tyłu M i wymaga podparcia dla zakupionych prowadnic', () => {
  const drawers = { systemId: 'blum-tandembox-antaro-m', nl: 500 };
  const result = design({ drawers });
  const back = required(result.interiors[0]?.drawers[0]).back;
  expect(result.diagnostics.find((d) => d.ruleId === 'part.minSize' && d.targets.parts?.includes(back))?.severity).toBe(
    'error',
  );
  expect(design({ drawers, divider: 'virtual' }).diagnostics.some((d) => d.key === 'drawer.support')).toBe(true);
});

/** SZ1 1050 × 2300 × 650, skrzydła Fiona, pełne boczne podparcia. */
function design(
  options: {
    widths?: Size[];
    divider?: 'partition' | 'virtual';
    setback?: number;
    drawers?: Partial<Drawers>;
    width?: number;
    doors?: boolean;
    both?: boolean;
    minShort?: number;
  } = {},
) {
  const raw = readFileSync(new URL('../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url), 'utf8');
  const src = decodeProjectJson(raw);
  if (!src.ok) throw new Error('R1a');
  const project: Project = src.project;
  if (options.minShort) project.cuttingService.minPart.short = options.minShort;
  const unit = required(project.units[0]);
  const tier = required(required(unit.bodies[0]).tiers[0]);
  unit.dims.w = options.width ?? 1050;
  if (options.doors === false) unit.fronts = [];
  tier.interior = {
    kind: 'split',
    id: 'n4',
    axis: 'x',
    sizes: options.widths ?? [{ flex: 1 }, { flex: 1 }],
    dividers: [{ id: 'n20', kind: options.divider ?? 'partition', setback: options.setback ?? 0 }],
    children: [
      {
        kind: 'cell',
        id: 'n6',
        insert: {
          kind: 'drawers',
          id: 'n7',
          systemId: 'gtv-h45-prestige',
          nl: 'auto',
          spacer: 'auto',
          placement: 'internal',
          items: [
            { id: 'n22', height: { mm: 200 } },
            { id: 'n23', height: { mm: 230 } },
          ],
          ...options.drawers,
        },
      },
      { kind: 'cell', id: 'n8' },
    ],
  };
  const first = tier.interior.children[0];
  if (options.both && first?.kind === 'cell' && first.insert?.kind === 'drawers') {
    tier.interior.children[1] = {
      kind: 'cell',
      id: 'n8',
      insert: {
        ...first.insert,
        id: 'n31',
        items: first.insert.items.map((item, i) => ({ ...item, id: `n${32 + i}` })),
      },
    };
  }
  return build(project, defaultCatalog);
}

describe('Szuflady w szafie z dwiema prowadnicami bocznymi', () => {
  it('dwa osobne komplety za skrzydłami, pełna lista cięć, okuć, kart i kroków', () => {
    const result = design();
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(result.assemblyPlan.blockers).toEqual([]);
    const drawers = required(result.interiors[0]).drawers;
    expect(drawers).toHaveLength(2);
    for (const [i, d] of drawers.entries()) {
      expect(d.nl).toBe(500);
      const panel = (key: string) => required(result.panels.find((p) => p.key === key));
      const bounds = (key: string) => panelWorldBox(panel(key).placement, panel(key));
      expect(bounds(d.bottom).min.y).toBe(121 + i * 200);
      expect(bounds(d.front).max.z).toBeCloseTo(555, 1);
      expect(bounds(d.front).max.z - bounds(d.back).min.z).toBe(d.nl);
      expect(result.partLabels[d.front]).toBe(`SZ1-SF${i + 1}-CZ`);
      const parts = [d.left, d.right, d.front, d.back, d.bottom, ...d.spacers];
      expect(parts.every((k) => result.cutList.some((r) => r.partKeys.includes(k)))).toBe(true);
      const joints = result.hardware.filter(
        (h) => h.assembly.action === 'drawerBox' && parts.includes(h.assembly.parts[0] ?? ''),
      );
      expect(joints).toHaveLength(8);
      for (const h of joints)
        expect(Math.abs(h.position.y - d.runnerY)).toBeGreaterThanOrEqual(d.runnerHeight / 2 + 5 - 1e-6);
      const nails = result.hardware.filter(
        (h) => h.assembly.action === 'drawerBottom' && h.assembly.parts[0] === d.bottom,
      );
      expect(new Set(nails.map((n) => n.assembly.parts[1]))).toEqual(new Set([d.left, d.right, d.front, d.back]));
      expect(d.supports).toHaveLength(2);
      expect(result.cutList.find((r) => r.partKeys.includes(d.front))?.notes).toContain('Gotowe L');
    }
    expect(result.bom.hardware.find((x) => x.itemId === 'gtv-h45-prestige-500')?.qty).toBe(2);
    expect(result.bom.hardware.find((x) => x.itemId === 'gtv-h45-mocowanie')).toMatchObject({
      qty: 2,
      verified: false,
    });
    expect(buildSceneModel(result, defaultCatalog).profiles.filter((p) => p.id.endsWith('/runner'))).toHaveLength(4);
    const docs = drillingDocuments(result, defaultCatalog);
    expect(docs.cards.find((c) => c.key === required(drawers[0]).left)?.pattern.faces.some((f) => f.holes.length)).toBe(
      true,
    );
    expect(result.assemblyPlan.steps.filter((s) => s.titleKey === 'assembly.drawerInsert')).toHaveLength(2);
  });

  it('automatyczne dystanse z płyty przy przegrodzie przesuniętej za rzeczywiste otwarcie', () => {
    const result = design({ widths: [{ mm: 530 }, { flex: 1 }] });
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    const d = required(required(result.interiors[0]).drawers[0]);
    expect(d.rightSpacer).toBe(36);
    expect(d.leftSpacer).toBe(0);
    expect(d.spacers.map((k) => result.partLabels[k])).toEqual(['SZ1-SF1-DP', 'SZ1-SF1-DP.2']);
    expect(
      design({ widths: [{ mm: 530 }, { flex: 1 }], drawers: { spacer: 0 } }).diagnostics.map((d) => d.key),
    ).toContain('drawer.passage');
    expect(design({ drawers: { spacer: 9 } }).diagnostics.map((d) => d.key)).toContain('drawer.spacerThickness');
  });

  it('wirtualna lub zbyt płytka przegroda nie może przyjąć prowadnicy', () => {
    for (const options of [{ divider: 'virtual' as const }, { setback: 30 }]) {
      const result = design(options);
      expect(result.diagnostics.map((d) => d.key)).toContain('drawer.support');
      expect(required(result.interiors[0]).drawers).toEqual([]);
      expect(result.bom.hardware.some((h) => h.itemId.startsWith('gtv-h45'))).toBe(false);
    }
  });

  it('stałe wysokości zostawiają górę wolną; flex dzieli resztę proporcjonalnie', () => {
    const result = design({
      drawers: {
        items: [
          { id: 'n22', height: { mm: 200 } },
          { id: 'n23', height: { flex: 1 } },
          { id: 'n24', height: { flex: 2 } },
        ],
      },
    });
    const drawers = required(result.interiors[0]).drawers;
    expect(drawers).toHaveLength(3);
    const heights = drawers.map((d) => required(result.panels.find((p) => p.key === d.left)).w);
    expect(heights).toEqual([159, 614, 1268]);
    expect(
      design({ drawers: { items: [{ id: 'n22', height: { mm: 2500 } }] } }).diagnostics.map((d) => d.key),
    ).toContain('drawer.stackHeight');
  });

  it('brak wystarczającej wysokości na oba złącza poza pasem prowadnicy blokuje cały stos', () => {
    const result = design({
      drawers: {
        items: [
          { id: 'n22', height: { mm: 200 } },
          { id: 'n23', height: { mm: 150 } },
        ],
      },
    });
    expect(result.diagnostics.map((d) => d.key)).toContain('drawer.joint');
    expect(required(result.interiors[0]).drawers).toEqual([]);
    expect(result.assemblyPlan.blockers).toHaveLength(1);
  });

  it('przejścia obu torów muszą istnieć równocześnie; zachowana kolejność skrzydeł', () => {
    const front = required(design().sliding[0]);
    const leaves = [0, 1, 0].map((channel, i) => ({
      ...required(front.leaves[0]),
      x0: i * 300,
      x1: (i + 1) * 300,
      channel,
    }));
    const gap = drawerPassage({ start: 200, end: 700 }, { opening: { ...front.opening, x0: 0, x1: 900 }, leaves });
    expect(gap).toEqual({ start: 300, end: 600 });
  });

  it('masa płyt pustej skrzynki wyczerpująca nośność blokuje eksport', () => {
    const result = design({ drawers: { items: [{ id: 'n22', height: { flex: 1 } }] } });
    expect(result.diagnostics.find((d) => d.key === 'drawer.weight')).toMatchObject({
      severity: 'error',
      params: { limit: 35 },
    });
    expect(result.assemblyPlan.blockers).toHaveLength(1);
  });
});
