import { describe, expect, it } from 'vitest';
import { defaultCatalog as catalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import { decodeProjectFile } from '@/core/model/file';
import type { HingedFront, Project } from '@/core/model/schema';
import { formatBuildDiagnostic } from '@/i18n/pl';
import file from '../../fixtures/projects/R3-szafa-uchylna.json';

function reference(): Project {
  const parsed = decodeProjectFile(file);
  if (!parsed.ok) throw Error('R3');
  return parsed.project;
}
function variant(changes: Partial<HingedFront>, cups = false, b?: number) {
  const p = reference();
  return build(
    {
      ...p,
      cuttingService: { ...p.cuttingService, services: { groove: false, cups, ...(b !== undefined && { cupB: b }) } },
      units: p.units.map((u) => ({
        ...u,
        fronts: u.fronts.map((f) => (f.kind === 'hinged' ? { ...f, ...changes } : f)),
      })),
    },
    catalog,
  );
}
describe('R3 – skrzydła, okucia i obróbka', () => {
  it.each([
    [750, 2],
    [751, 3],
    [1500, 3],
    [1501, 4],
    [2100, 4],
    [2101, 5],
    [2500, 5],
    [2501, 0],
  ])('wysokość frontu %i i liczba zawiasów zgodna z wykresem producenta', (height, count) => {
    for (const hingeSystemId of ['blum-clip-top-110', 'gtv-echc-prestige']) {
      const p = reference();
      const unit = p.units[0];
      const tier = unit?.bodies[0]?.tiers[0];
      const front = unit?.fronts[0];
      if (!unit || !tier || front?.kind !== 'hinged') throw Error('Brak korpusu wzorca R3');
      unit.dims = { w: 403, h: height + 103, d: 600 };
      tier.interior = { kind: 'cell', id: front.covers };
      unit.fronts = [{ ...front, leaves: 1, hingeSystemId }];
      const r = build(p, catalog);
      expect(r.interiors[0]?.hinged?.[0]?.hinges.length ?? 0).toBe(count);
      expect(r.diagnostics.some((d) => d.key === 'hinge.size')).toBe(count === 0);
    }
  });
  it.each([
    {
      reason: 'szerokości',
      w: 703,
      h: 1303,
      leaves: 1,
      hingeSystemId: 'blum-clip-top-110',
      params: { width: 700, height: 1200, widthLimit: 650 },
      diagnosis: /700\s+mm szerokości.*szerokość do 650\s+mm/,
      fix: 'wybierz „Para lewa i prawa”',
    },
    {
      reason: 'szerokości, gdy para też się nie mieści',
      w: 1403,
      h: 2203,
      leaves: 1,
      hingeSystemId: 'blum-clip-top-110',
      params: { width: 1400, height: 2100, widthLimit: 650 },
      diagnosis: /1400\s+mm szerokości.*szerokość do 650\s+mm/,
      fix: 'Zwęź obszar frontu w edytorze wnętrza',
    },
    {
      reason: 'wysokości',
      w: 403,
      h: 2604,
      leaves: 1,
      hingeSystemId: 'blum-clip-top-110',
      params: { width: 400, height: 2501, heightLimit: 2500 },
      diagnosis: /2501\s+mm wysokości.*wysokość do 2500\s+mm/,
      fix: 'podziel komorę półką stałą',
    },
    {
      reason: 'rozstawu',
      w: 1000,
      h: 800,
      leaves: 2,
      hingeSystemId: 'blum-clip-top-110',
      params: { width: 497, height: 697, heightRequired: 697, side: 'L' },
      diagnosis: /Lewe skrzydło ma 497\s+mm szerokości.*wysokość powyżej 697\s+mm/,
      fix: 'zwiększ wysokość obszaru frontu lub go zwęź',
    },
    {
      reason: 'masy z zapasem',
      w: 603,
      h: 2603,
      leaves: 1,
      hingeSystemId: 'gtv-echc-prestige',
      boardId: 'egger-u708-st9-18',
      params: { width: 600, height: 2500, mass: 18.9, massLimit: 20, reserve: 10 },
      diagnosis: /18,9 kg.*20,79 kg z 10% zapasu.*20 kg/,
      fix: 'wybierz lżejszą płytę dla frontów',
    },
  ] as const)('podaje podstawę odrzucenia $reason oraz sposób naprawy', (testCase) => {
    const p = reference();
    const unit = p.units[0];
    const tier = unit?.bodies[0]?.tiers[0];
    const front = unit?.fronts[0];
    if (!unit || !tier || front?.kind !== 'hinged') throw Error('Brak korpusu wzorca R3');
    unit.dims = { w: testCase.w, h: testCase.h, d: 600 };
    tier.interior = { kind: 'cell', id: front.covers };
    unit.fronts = [
      {
        ...front,
        leaves: testCase.leaves,
        hingeSystemId: testCase.hingeSystemId,
        ...('boardId' in testCase && { boardId: testCase.boardId }),
      },
    ];
    const issue = build(p, catalog).diagnostics.find((d) => d.key === 'hinge.size');
    expect(issue).toMatchObject({ params: testCase.params, targets: { nodes: [front.id] } });
    if (!issue) throw Error('Brak diagnostyki zawiasów');
    const message = formatBuildDiagnostic(issue.key, issue.params);
    expect(message).toMatch(testCase.diagnosis);
    expect(message).toContain(testCase.fix);
  });
  it('assumption: szczeliny projektu wynoszą 1,5 mm przy zewnętrznych bokach oraz 3 mm między skrzydłami', () => {
    const [left, right] = variant({}).interiors[0]?.hinged ?? [];
    expect(left?.bounds.min.x).toBe(1.5);
    expect(1000 - (right?.bounds.max.x ?? 0)).toBe(1.5);
    expect((right?.bounds.min.x ?? 0) - (left?.bounds.max.x ?? 0)).toBe(3);
  });
  it('zamyka wszystkie dwa skrzydła na czterech rzeczywistych zawiasach każde i zachowuje dostęp do dwóch szuflad', () => {
    const r = variant({});
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(r.assemblyPlan.blockers).toEqual([]);
    const layout = r.interiors[0];
    expect(layout?.drawers).toHaveLength(2);
    expect(layout?.hinged).toHaveLength(2);
    for (const leaf of layout?.hinged ?? []) {
      expect(leaf.hinges).toHaveLength(4);
      expect(leaf).toMatchObject({
        variant: 'full',
        overlay: 16.5,
        cupB: 5.5,
        angle: 110,
        hingeItemId: 'blum-110-full',
      });
      const panel = r.panels.find((p) => p.key === leaf.key);
      expect(panel).toMatchObject({ l: 2097, w: 497, t: 18 });
      expect(panel?.machining.filter((h) => h.purpose === 'hingeCup')).toHaveLength(4);
      expect(panel?.machining.filter((h) => h.purpose === 'hingePull')).toHaveLength(2);
      for (const h of panel?.machining.filter((h) => h.purpose === 'hingeCup') ?? [])
        expect(h).toMatchObject({ face: 'A', dia: 35, depth: 13, y: 23, by: 'diy' });
    }
    for (const [item, qty] of [
      ['blum-110-full', 8],
      ['blum-173l6100', 8],
      ['blum-609-15', 16],
      ['blum-609-17', 16],
      ['gtv-ray-128', 2],
    ] as const)
      expect(r.bom.hardware.find((i) => i.itemId === item)?.qty).toBe(qty);
  });
  it('przekazuje wyłącznie puszki do hurtowni i odrzuca zły profil B', () => {
    const r = variant({}, true, 5.5);
    expect(r.panels.flatMap((p) => p.machining.filter((h) => h.by === 'service'))).toHaveLength(8);
    expect(variant({}, true, 3).diagnostics.some((d) => d.ruleId === 'hinge.overlay')).toBe(true);
    expect(variant({}, true, 5).interiors[0]?.hinged?.[0]).toMatchObject({ cupB: 5, adjustment: 0.5 });
  });
  it.each([
    ['blum-clip-top-110', 'blum-110-half', 6],
    ['gtv-echc-prestige', 'gtv-echc-half', 4.5],
    ['hettich-sensys-110', 'hettich-sensys-half', 4.5],
  ] as const)('dwóch sąsiadów na jednej przegrodzie, %s', (hingeSystemId, hingeItemId, cupB) => {
    const p = reference();
    const half = (id: string, covers: string, hingeSide: 'L' | 'R'): HingedFront => ({
      kind: 'hinged',
      id,
      covers,
      hingeSide,
      leaves: 1,
      style: 'overlay',
      hingeSystemId,
    });
    const result = build(
      { ...p, units: p.units.map((u) => ({ ...u, fronts: [half('left', 'n5', 'R'), half('right', 'n7', 'L')] })) },
      catalog,
    );
    const leaves = result.interiors[0]?.hinged ?? [];
    expect(leaves).toHaveLength(2);
    for (const leaf of leaves) expect(leaf).toMatchObject({ variant: 'half', overlay: 7.5, cupB, hingeItemId });
    expect(leaves[0]?.support).toBe(leaves[1]?.support);
    expect((leaves[1]?.bounds.min.x ?? 0) - (leaves[0]?.bounds.max.x ?? 0)).toBe(3);
    const axis = leaves[0]?.hinges ?? [];
    expect(leaves[1]?.hinges.every((x) => axis.every((y) => Math.abs(x - y) >= 16))).toBe(true);
  });
  // https://shop.hettich.com/pl_PL/p/9071205 · rysunek TH: Ø35 × 12,9 mm, 52 × 5,5 mm.
  // https://shop.hettich.com/pl_PL/p/9071575 · prowadnik D0 z otworami 37 × 32 mm.
  it('wierci puszki i oznacza wkręty Hettich TH 52 lustrzanie na obu frontach', () => {
    const result = variant({ hingeSystemId: 'hettich-sensys-110' });
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(result.assemblyPlan.blockers).toEqual([]);
    const leaves = result.interiors[0]?.hinged ?? [];
    expect(leaves).toHaveLength(2);
    for (const leaf of leaves) {
      expect(leaf).toMatchObject({ variant: 'full', cupB: 4, overlay: 16.5, hingeItemId: 'hettich-sensys-full' });
      const panel = result.panels.find(({ key }) => key === leaf.key);
      const host = result.panels.find(({ key }) => key === leaf.support);
      if (!panel || !host) throw Error('Brak frontu lub podparcia R3');
      const edgeX = leaf.side === 'L' ? leaf.bounds.min.x : leaf.bounds.max.x;
      const inward = leaf.side === 'L' ? 1 : -1;
      const marks = panel.machining.filter(({ purpose }) => purpose === 'hingeCupMark');
      const cups = panel.machining.filter(({ purpose }) => purpose === 'hingeCup');
      expect(cups).toHaveLength(4);
      expect(marks).toHaveLength(8);
      for (const cup of cups) {
        expect(cup).toMatchObject({ face: 'A', dia: 35, depth: 12.9 });
        const centre = toWorld(panel.placement, cup);
        expect(centre.x).toBeCloseTo(edgeX + inward * 21.5);
        const paired = marks
          .map((hole) => toWorld(panel.placement, hole))
          .filter((m) => Math.abs(m.y - centre.y) <= 26);
        expect(paired.map(({ y }) => y - centre.y).sort((a, b) => a - b)).toEqual([-26, 26]);
        expect(paired.every(({ x }) => Math.abs(x - centre.x - inward * 5.5) < 0.001)).toBe(true);
      }
      const hostFront = panelWorldBox(host.placement, host).max.z;
      const plateHoles = host.machining.filter(({ purpose }) => purpose === 'hingePlate');
      expect(plateHoles).toHaveLength(8);
      const platePoints = plateHoles.map((hole) => toWorld(host.placement, hole));
      for (const y of leaf.hinges) {
        expect(platePoints).toContainEqual(expect.objectContaining({ y: y - 16, z: hostFront - 37 }));
        expect(platePoints).toContainEqual(expect.objectContaining({ y: y + 16, z: hostFront - 37 }));
      }
    }
    for (const [itemId, qty] of [
      ['hettich-sensys-full', 8],
      ['hettich-9071575', 8],
      ['hettich-71925', 16],
      ['screw-sensys-plate-4.5x16', 16],
    ] as const)
      expect(result.bom.hardware).toContainEqual(expect.objectContaining({ itemId, qty }));
    expect(
      result.assemblyPlan.steps.find(({ titleKey }) => titleKey === 'assembly.prepareHinged')?.instruction,
    ).toContain('9071205');
  });

  // https://www.hettich.com/fileadmin/Media_Center/Catalogue/Sensys_Brochure_1121__918941701_US_Pattern.pdf#page=66
  it('cofa prowadnik Sensys wpuszczany o grubość frontu plus 1 mm względem linii 37', () => {
    const result = variant({ style: 'inset', hingeSystemId: 'hettich-sensys-110' });
    const leaf = result.interiors[0]?.hinged?.[0];
    expect(leaf).toMatchObject({ variant: 'inset', cupB: 3, adjustment: -1, hingeItemId: 'hettich-sensys-inset' });
    const side = result.panels.find(({ key }) => key === leaf?.support);
    if (!side) throw Error('Brak podparcia frontu wpuszczanego');
    const points = side.machining.filter(({ purpose }) => purpose === 'hingePlate');
    expect(points).toHaveLength(8);
    const front = panelWorldBox(side.placement, side).max.z;
    expect(points.every((hole) => toWorld(side.placement, hole).z === front - 56)).toBe(true);
  });

  // https://www.hettich.com/fileadmin/Media_Center/Catalogue/Sensys_Brochure_1121__918941701_US_Pattern.pdf#page=66
  it.each([
    [1000, 2],
    [1001, 3],
    [1701, 4],
    [2201, 5],
    [2401, 6],
    [2601, 7],
    [2801, 0],
  ])('dobiera zawiasy Sensys dla frontu o wysokości %i mm', (height, count) => {
    const project = reference();
    const unit = project.units[0];
    const tier = unit?.bodies[0]?.tiers[0];
    const front = unit?.fronts[0];
    if (!unit || !tier || front?.kind !== 'hinged') throw Error('Brak korpusu wzorca R3');
    unit.dims = { w: 403, h: height + 103, d: 600 };
    tier.interior = { kind: 'cell', id: front.covers };
    unit.fronts = [{ ...front, leaves: 1, hingeSystemId: 'hettich-sensys-110' }];
    const result = build(project, catalog);
    expect(result.interiors[0]?.hinged?.[0]?.hinges.length ?? 0).toBe(count);
    expect(result.diagnostics.some(({ key }) => key === 'hinge.size')).toBe(count === 0);
  });
  it('stosuje odrębne geometrie, kody i kompletację GTV oraz frontów wpuszczanych', () => {
    const g = variant({ hingeSystemId: 'gtv-echc-prestige' });
    expect(g.interiors[0]?.hinged?.[0]).toMatchObject({ cupB: 3.5, angle: 102, hingeItemId: 'gtv-echc-full' });
    expect(g.bom.hardware.find((i) => i.itemId === 'gtv-echc-full')?.qty).toBe(8);
    const b = variant({ style: 'inset' });
    expect(b.interiors[0]?.hinged?.[0]).toMatchObject({
      cupB: 5,
      overlay: -2,
      variant: 'inset',
      hingeItemId: 'blum-110-inset',
    });
  });
  it('podaje brak miejsca na długi uchwyt RAY i wyznacza otwory dla krótszego', () => {
    const project = reference();
    const unit = project.units[0];
    const tier = unit?.bodies[0]?.tiers[0];
    const front = unit?.fronts[0];
    if (!unit || !tier || front?.kind !== 'hinged') throw Error('Brak korpusu wzorca R3');
    unit.dims = { w: 130, h: 443, d: 600 };
    tier.interior = { kind: 'cell', id: front.covers };
    unit.fronts = [{ ...front, leaves: 1, handleId: 'gtv-ray-320' }];
    const tooLong = build(project, catalog);
    expect(tooLong.diagnostics.find(({ key }) => key === 'hinge.pullSize')?.params).toEqual({
      length: 360,
      height: 340,
    });
    unit.fronts = [{ ...front, leaves: 1, handleId: 'gtv-ray-192' }];
    const result = build(project, catalog);
    const leafKey = result.interiors[0]?.hinged?.[0]?.key;
    const leaf = result.panels.find(({ key }) => key === leafKey);
    const holes = leaf?.machining.filter(({ purpose }) => purpose === 'hingePull') ?? [];
    expect(holes).toHaveLength(2);
    if (!leaf || !holes[0] || !holes[1]) throw Error('Brak wierceń uchwytu');
    expect(Math.abs(toWorld(leaf.placement, holes[1]).y - toWorld(leaf.placement, holes[0]).y)).toBe(192);
    expect(result.bom.hardware).toContainEqual(expect.objectContaining({ itemId: 'gtv-ray-192', qty: 1 }));
  });
  it('podaje grubość niepasującej płyty i zakres wybranego zawiasu', () => {
    const r = variant({ boardId: 'egger-u708-st9-25', hingeSystemId: 'blum-clip-top-110' });
    const issue = r.diagnostics.find((d) => d.key === 'hinge.material');
    expect(issue?.params).toEqual({ thickness: 25, system: 'Blum CLIP top BLUMOTION 110°', min: 16, max: 18 });
    expect(formatBuildDiagnostic('hinge.material', issue?.params ?? {})).toBe(
      'Wybrana płyta na front ma 25\u00a0mm grubości. Do zawiasów „Blum CLIP top BLUMOTION 110°” wybierz płytę wiórową lub MDF o grubości 16–18\u00a0mm.',
    );
  });
  it('odsuwa zawias od przedniej krawędzi półki stałej w rzeczywistej szafie', () => {
    const p = reference();
    const root = p.units[0]?.bodies[0]?.tiers[0]?.interior;
    if (root?.kind !== 'split' || root.children[1]?.kind !== 'split') throw Error('Brak pól R3');
    root.children[1].sizes = [{ mm: 707 }, { flex: 1 }];
    const r = build(p, catalog);
    const [left, right] = r.interiors[0]?.hinged ?? [];
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(left?.hinges).toEqual([201.5, 833.8, 1466.2, 2098.5]);
    // Półka od 118+707 do 843. Ramię nie może znaleźć się w tym zakresie ani dotykać płyty.
    expect(right?.hinges).toHaveLength(4);
    expect(right?.hinges.every((y) => y + 57 / 2 + 2 <= 825 || y - 57 / 2 - 2 >= 843)).toBe(true);
  });
  it('zgłasza zbyt mały dystans przy wysuwie i zbyt płytką komorę dla szuflady', () => {
    const p = reference();
    const root = p.units[0]?.bodies[0]?.tiers[0]?.interior;
    if (root?.kind !== 'split' || root.children[1]?.kind !== 'split') throw Error('Brak pól R3');
    const cell = root.children[1].children[0];
    if (cell?.kind !== 'cell' || cell.insert?.kind !== 'drawers') throw Error('Brak szuflady');
    cell.insert.spacer = 0;
    expect(build(p, catalog).diagnostics.map((d) => d.key)).toContain('drawer.passage');
    expect(variant({ style: 'inset', hingeSystemId: 'gtv-echc-prestige' }).diagnostics.map((d) => d.key)).toContain(
      'drawer.depth',
    );
  });
});
