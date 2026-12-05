import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { decodeProjectJson } from '@/core/model/file';

const cases = [
  {
    system: 'hettich-quadro-v6',
    code: '9269757',
    catchCode: '9144597',
    depth: 500,
    width: 436,
    recess: 12.5,
    maxLoad: 30,
  },
  {
    system: 'grass-dynapro-40',
    code: 'F130107820',
    catchCode: 'F134117193',
    depth: 490,
    width: 440,
    recess: 10,
    maxLoad: 40,
  },
] as const;

it.each(cases)(
  'składa wpuszczane dno i montuje prowadnice $system',
  ({ system, code, catchCode, depth, width, recess, maxLoad }) => {
    const raw = readFileSync(new URL('../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url), 'utf8');
    const decoded = decodeProjectJson(raw);
    if (!decoded.ok) throw new Error('Nie można odczytać wzorca R1a');
    const { project } = decoded;
    const unit = project.units[0];
    const tier = unit?.bodies[0]?.tiers[0];
    if (!unit || !tier) throw new Error('Brak korpusu wzorca R1a');
    unit.dims.w = 486;
    unit.fronts = [];
    tier.interior = {
      id: tier.interior.id,
      kind: 'cell',
      insert: {
        id: `n${project.nextId++}`,
        kind: 'drawers',
        placement: 'internal',
        systemId: system,
        nl: 500,
        spacer: 'auto',
        items: [{ id: `n${project.nextId++}`, height: { mm: 200 } }],
      },
    };

    const result = build(project, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(result.assemblyPlan.blockers).toEqual([]);
    const drawer = result.interiors[0]?.drawers[0];
    if (!drawer?.undermount) throw new Error('Brak szuflady na prowadnicach ukrytych');
    expect(drawer).toMatchObject({ nl: 500, boxWidth: width, undermount: { boxDepth: depth, bottomRecess: recess } });
    const side = result.panels.find(({ key }) => key === drawer.left);
    const floor = result.panels.find(({ key }) => key === drawer.bottom);
    const back = result.panels.find(({ key }) => key === drawer.back);
    if (!side || !floor || !back) throw new Error('Brak ścian i dna skrzynki');
    const [sideBox, floorBox, backBox] = [side, floor, back].map((panel) => panelWorldBox(panel.placement, panel));
    expect(floorBox?.min.y).toBe((sideBox?.min.y ?? 0) + recess);
    expect(backBox?.min.y).toBe(floorBox?.min.y);
    expect(floor).toMatchObject({ l: depth - 32, w: width - 32, t: 16 });

    const bottom = result.assemblyPlan.steps.find(({ titleKey }) => titleKey === 'assembly.drawerBottom');
    const runners = result.assemblyPlan.steps.find(({ titleKey }) => titleKey === 'assembly.undermountDrawerRunners');
    const insert = result.assemblyPlan.steps.find(({ titleKey }) => titleKey === 'assembly.drawerInsert');
    if (!bottom || !runners || !insert) throw new Error('Brak kroków montażu');
    expect(bottom).toMatchObject({ phase: 'P2', action: 'attach' });
    expect(bottom.instruction).toContain(`${recess.toLocaleString('pl-PL')} mm powyżej`);
    expect(bottom.hardware.map(({ itemId }) => defaultCatalog.item(itemId)?.manufacturerCode)).toContain(catchCode);
    expect(runners).toMatchObject({ phase: 'P8', action: 'attach' });
    expect(runners.hardware.map(({ itemId }) => defaultCatalog.item(itemId)?.manufacturerCode)).toContain(code);
    expect(insert.dependsOn).toContain(runners.id);
    expect(insert.instruction).toContain(`${maxLoad} kg`);
  },
);
