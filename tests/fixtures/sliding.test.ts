import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { defaultCatalog, loadCatalog } from '@/catalog';
import { applyCommand } from '@/core/edit/apply';
import { build } from '@/core/engine/build';
import { buildSlidingFront } from '@/core/engine/parts/sliding';
import { handedness } from '@/core/geometry/axis6';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { decodeProjectJson } from '@/core/model/file';
import type { Project } from '@/core/model/schema';

function fixture(name: string): Project {
  const file = new URL(`../../fixtures/projects/${name}.json`, import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok) throw new Error(`Nie można odczytać wzorca ${name}`);
  return decoded.project;
}

const r1a = fixture('R1a-szafa-przesuwna-2s');
const r1b = fixture('R1b-szafa-przesuwna-3s');

describe('drzwi przesuwne w build()', () => {
  it('obraca skrzydła, lica formatek i mocowania toru od tyłu względem środka rzeczywistego otworu', () => {
    const unit = r1b.units[0];
    const front = unit?.fronts[0];
    if (!unit || front?.kind !== 'sliding' || !front.tierId) throw new Error('Brak drzwi wzorca');
    const opening = { x0: 41, x1: 2405, y0: 61, y1: 2225, zRear: 31, zFront: 681 };
    const input = {
      prefix: 'korpus',
      unit,
      front,
      tierId: front.tierId,
      opening,
      catalog: defaultCatalog,
      precision: r1b.cuttingService.precision,
    };
    const forward = buildSlidingFront(input);
    const rear = buildSlidingFront({ ...input, front: { ...front, side: 'rear' } });
    expect(forward.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(rear.diagnostics).toEqual(forward.diagnostics);
    expect(rear.layout?.side).toBe('rear');
    expect(rear.layout?.leaves).toHaveLength(3);
    expect(rear.linear).toEqual(forward.linear);

    const acrossX = opening.x0 + opening.x1;
    const acrossZ = opening.zRear + opening.zFront;
    const turn = ({ x, y, z }: { x: number; y: number; z: number }) => ({ x: acrossX - x, y, z: acrossZ - z });
    expect(forward.hardware.some(({ assembly }) => assembly.action === 'track')).toBe(true);
    expect(rear.hardware.map(({ position }) => position)).toEqual(
      forward.hardware.map(({ position }) => turn(position)),
    );
    for (const [i, panel] of forward.panels.entries()) {
      const rearPanel = rear.panels[i];
      if (!rearPanel) throw new Error('Brak odwróconej formatki');
      expect(handedness(rearPanel.placement.axes)).toBe(1);
      expect(rearPanel.placement.axes.n).toBe('+z');
      expect(rearPanel.placement.origin).toEqual(turn(panel.placement.origin));
      expect(rearPanel.machining).toEqual(panel.machining);
    }
    expect(rear.layout?.leaves.map(({ x0, x1, zCentre }) => [x0, x1, zCentre])).toEqual(
      forward.layout?.leaves.map(({ x0, x1, zCentre }) => [acrossX - x1, acrossX - x0, acrossZ - zCentre]),
    );
    expect(rear.layout?.overlapCentres).toEqual(forward.layout?.overlapCentres.map((x) => acrossX - x).reverse());
  });

  it('po zmianie profilu aktualizuje formatki oraz listę cięć bez zmiany klucza wypełnienia', () => {
    const { sliding } = build(r1a, defaultCatalog);
    const original = sliding[0];
    if (!original) throw new Error('Brak drzwi wzorca');
    const edited = applyCommand(r1a, {
      type: 'setSlidingFront',
      frontId: original.frontId,
      patch: { systemId: 'sevroll-gemini-18-oaza' },
    });
    if (!edited.ok) throw new Error('Zmiana profilu została odrzucona');
    const result = build(edited.project, defaultCatalog);
    expect(result.sliding[0]).toMatchObject({
      leafW: 796,
      filling: { h: 2120, w: 789 },
      overlapCentres: [800],
      leaves: original.leaves.map(({ fillingKey }) => ({ fillingKey })),
    });
    const profiles = result.linear.filter(({ itemId }) => defaultCatalog.item(itemId)?.kind === 'profile');
    expect(profiles).toHaveLength(6);
    expect(profiles.filter(({ itemId }) => itemId === 'gemini-18-uchwyt-oaza')).toHaveLength(4);
    expect(
      profiles.filter(({ itemId, length }) => itemId === 'gemini-18-katownik-k2-decor' && length === 748),
    ).toHaveLength(2);
  });

  it('nadpisuje materiał wybranej formatki, zachowując starsze ustawienie po usunięciu nadpisania', () => {
    const baseBoard = defaultCatalog.board('plyta-wiorowa-18-biala');
    const [unit] = r1a.units;
    const original = build(r1a, defaultCatalog).sliding[0];
    const partKey = original?.leaves[1]?.fillingKey;
    if (!unit || !baseBoard || !original || !partKey) throw new Error('Brak elementów wzorca');
    const custom = { ...baseBoard, id: 'plyta-testowa', tAct: 18.3, kgM2: 60 };
    const catalog = loadCatalog({ ...defaultCatalog.data, boards: [...defaultCatalog.data.boards, custom] });
    const older = applyCommand(r1a, {
      type: 'setLeafFillings',
      frontId: original.frontId,
      leafIndex: 1,
      fillings: [{ kind: 'board', height: { flex: 1 }, materialId: baseBoard.id }],
    });
    if (!older.ok) throw new Error('Nie można ustawić materiału w starszym formacie');
    const edited = applyCommand(older.project, {
      type: 'setPartOverride',
      unitId: unit.id,
      partKey,
      override: { boardId: custom.id },
    });
    if (!edited.ok) throw new Error('Nadpisanie zostało odrzucone');
    const result = build(edited.project, catalog);
    expect(result.panels.find(({ key }) => key === partKey)).toMatchObject({ boardId: custom.id, t: 18.3 });
    expect(result.sliding[0]?.leaves[1]?.fillingMassKg).toBeCloseTo(99.4704, 4);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({ ruleId: 'sliding.leafWeight', targets: { parts: [partKey] } }),
    );
    const reset = applyCommand(edited.project, { type: 'setPartOverride', unitId: unit.id, partKey, override: null });
    if (!reset.ok) throw new Error('Reset materiału został odrzucony');
    expect(build(reset.project, catalog).panels.find(({ key }) => key === partKey)?.boardId).toBe(baseBoard.id);
  });

  it('zachowuje podgląd starszej konfiguracji i sygnalizuje liczbę skrzydeł poza dokumentacją', () => {
    const original = build(r1a, defaultCatalog).sliding[0];
    if (!original) throw new Error('Brak drzwi wzorca');
    const edited = applyCommand(r1a, { type: 'setSlidingFront', frontId: original.frontId, patch: { leafCount: 6 } });
    if (!edited.ok) throw new Error('Starszy zapis ma się dalej wczytywać');
    const result = build(edited.project, defaultCatalog);
    expect(result.sliding[0]?.n).toBe(6);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({ ruleId: 'sliding.leafCount', severity: 'error', params: { count: 6, limit: 5 } }),
    );
  });

  it('Focus II C odrzuca zbyt wąskie wypełnienie, w którym nachodzą na siebie gniazda wózków', () => {
    const units = r1a.units.map((unit) => ({
      ...unit,
      dims: { ...unit.dims, w: 285 },
      fronts: unit.fronts.map((front) =>
        front.kind === 'sliding' ? { ...front, systemId: 'sevroll-gemini-18-focus-ii' } : front,
      ),
    }));
    const result = build({ ...r1a, units }, defaultCatalog);
    expect(result.panels.filter(({ role }) => role === 'slidingFilling')).toEqual([]);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        ruleId: 'sliding.pocketsFit',
        severity: 'error',
        params: { minWidth: 136, minHeight: 50 },
      }),
    );
  });
  it.each([
    { project: r1a, n: 2, w: 782, s: 1564, stockLength: 1700, screws: 14, overlapCentres: [800] },
    { project: r1b, n: 3, w: 791, s: 2364, stockLength: 3000, screws: 20, overlapCentres: [809.5, 1590.5] },
  ])('odtwarza formatki i tory dla $project.name według §3 i §6 wzorca', (expected) => {
    const { project, n, w, s, stockLength, screws, overlapCentres } = expected;
    const result = build(project, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    expect(result.sliding).toMatchObject([{ n, overlapCentres, frontClearance: 95, aboveCarcass: 0, leafT: 18 }]);
    const panels = result.panels.filter((panel) => panel.role === 'slidingFilling');
    expect(panels).toHaveLength(n);
    panels.forEach((panel, index) => {
      expect(panel).toMatchObject({ l: 2120, w, t: 18, edges: {}, fitTolerance: 0.5, machining: [] });
      expect(panel.key).toMatch(new RegExp(`/SK${index + 1}-WP$`));
      expect(result.sliding[0]?.leaves[index]?.fillingKey).toBe(panel.key);
    });
    expect(result.linear.filter(({ itemId }) => defaultCatalog.item(itemId)?.kind === 'track')).toMatchObject([
      { itemId: 'gemini-18-tor-gorny', length: s, stockLength },
      { itemId: 'gemini-18-tor-dolny', length: s, stockLength },
    ]);
    expect(result.hardware.filter(({ itemId }) => itemId === 'wkret-3.5x16')).toHaveLength(screws);
  });

  it('wylicza zakładki raz i używa ich także do podziału pleców', () => {
    const deriveSlidingSystem = vi.fn(defaultCatalog.deriveSlidingSystem);
    const result = build(r1b, { ...defaultCatalog, deriveSlidingSystem });
    expect(deriveSlidingSystem).toHaveBeenCalledTimes(1);
    expect(result.sliding[0]?.overlapCentres).toEqual([809.5, 1590.5]);
    expect(result.panels.filter((panel) => panel.role === 'back')).toHaveLength(2);
    const interior = result.interiors[0];
    expect(interior?.dividers.filter((divider) => divider.kind === 'partition')).toHaveLength(2);
    expect(interior?.rails).toHaveLength(3);
  });

  it('zachowuje korpus i zakładki, gdy brakuje handlowego odcinka toru', () => {
    const catalog = loadCatalog({
      ...defaultCatalog.data,
      hardware: defaultCatalog.data.hardware.map((item) =>
        item.id === 'gemini-18-tor-gorny' ? { ...item, stockLengths: [1000] } : item,
      ),
    });
    const result = build(r1b, catalog);
    expect(result.sliding[0]?.overlapCentres).toEqual([809.5, 1590.5]);
    expect(result.panels.filter((panel) => panel.role === 'back')).toHaveLength(2);
    expect(result.linear.filter(({ itemId }) => defaultCatalog.item(itemId)?.kind === 'track')).toMatchObject([
      { itemId: 'gemini-18-tor-dolny', length: 2364, stockLength: 3000 },
    ]);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        ruleId: 'sliding.trackStock',
        severity: 'error',
        params: { id: 'gemini-18-tor-gorny', length: 2364 },
      }),
    );
  });

  it('podaje cięcie rączki i zgłasza brak odpowiedniego odcinka handlowego', () => {
    const units = r1a.units.map((unit) => ({ ...unit, dims: { ...unit.dims, h: 2879 } }));
    const result = build({ ...r1a, units }, defaultCatalog);
    const cuts = result.linear.filter(({ itemId }) => itemId === 'gemini-18-uchwyt-linia');
    expect(cuts).toHaveLength(4);
    expect(cuts.every(({ length, stockLength }) => length === 2701 && stockLength === undefined)).toBe(true);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        ruleId: 'sliding.handleStock',
        params: { id: 'gemini-18-uchwyt-linia', length: 2701 },
      }),
    );
  });

  it('zachowuje korpus przy nieznanym systemie w starszym pliku projektu', () => {
    const units = r1a.units.map((unit) => ({
      ...unit,
      fronts: unit.fronts.map((front) =>
        front.kind === 'sliding' ? { ...front, systemId: 'nieznany-system' } : front,
      ),
    }));
    const result = build({ ...r1a, units }, defaultCatalog);
    expect(
      result.panels.filter((panel) =>
        ['sideLeft', 'sideRight', 'top', 'bottom', 'plinthFront', 'plinthRear', 'back'].includes(panel.role),
      ),
    ).toHaveLength(7);
    expect(result.sliding).toEqual([]);
    expect(result.linear.filter((part) => part.itemId.startsWith('gemini-18'))).toEqual([]);
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ ruleId: 'sliding.system', severity: 'error' }));
  });

  it('assumption: formatki skrzydeł pozostają między strefą wnętrza i frontem oraz w świetle otworu', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 600, max: 2050 }),
        fc.integer({ min: 1600, max: 2700 }),
        fc.integer({ min: 250, max: 750 }),
        (w, h, d) => {
          const units = r1a.units.map((unit) => ({ ...unit, dims: { w, h, d } }));
          const result = build({ ...r1a, units }, defaultCatalog);
          const [sliding] = result.sliding;
          if (!sliding) throw new Error('Brak układu drzwi w prawidłowym korpusie');
          const { opening, frontClearance, n } = sliding;
          const panels = result.panels.filter((panel) => panel.role === 'slidingFilling');
          expect(panels).toHaveLength(n);
          for (const panel of panels) {
            const box = panelWorldBox(panel.placement, panel);
            expect(box.min.x).toBeGreaterThanOrEqual(opening.x0);
            expect(box.max.x).toBeLessThanOrEqual(opening.x1);
            expect(box.min.y).toBeGreaterThanOrEqual(opening.y0);
            expect(box.max.y).toBeLessThanOrEqual(opening.y1);
            expect(box.min.z).toBeGreaterThan(opening.zFront - frontClearance);
            expect(box.max.z).toBeLessThanOrEqual(opening.zFront);
          }
        },
      ),
    );
  });
});
