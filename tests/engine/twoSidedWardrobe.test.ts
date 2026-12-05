import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { slidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { assemblyManualData } from '@/export/assemblyManualData';
import { buildSceneModel } from '@/render/scene/buildSceneModel';
import { slidingTarget } from '@/render/scene/slidingTravel';
import { presets } from '@/state/presets';

const mountingNote = 'Sposób zamocowania i usztywnienia zgodny z uzgodnionym projektem wykonawcy.';

function wardrobe() {
  const project = structuredClone(presets.r1a);
  const unit = project.units[0];
  const front = unit?.fronts[0];
  if (!unit || front?.kind !== 'sliding') throw new Error('Brak szafy we wzorcu R1a');
  const rear = { ...front, id: `n${project.nextId++}`, side: 'rear' as const, systemId: 'sevroll-gemini-18-oaza' };
  unit.construction.back = { kind: 'none' };
  unit.fronts.push(rear);
  return { project, unit, front, rear };
}

describe('szafa z drzwiami przesuwnymi od przodu i tyłu', () => {
  it('rozdziela zestawy torów, zachowuje wspólną przestrzeń i oznacza oba zestawy do zamówienia', () => {
    const { project, front, rear } = wardrobe();
    const result = build(project, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const tracks = result.hardware.filter(({ assembly }) => assembly.action === 'track');
    expect(new Set(tracks.map(({ position }) => position.z))).toEqual(new Set([610, 40]));
    expect(result.panels.some(({ role }) => role === 'back')).toBe(false);
    const visibleSide = result.panels.find(({ role }) => role === 'sideLeft');
    expect(visibleSide?.edges.D2).toBe(visibleSide?.edges.D1);
    const shelf = result.panels.find(({ role }) => role === 'adjShelf' || role === 'fixedShelf');
    if (!shelf) throw new Error('Brak półki w szafie');
    const { min, max } = panelWorldBox(shelf.placement, shelf);
    expect(min.z).toBeGreaterThanOrEqual(95);
    expect(max.z).toBeLessThanOrEqual(555);
    expect(result.hardware.some(({ assembly }) => assembly.action === 'anchor')).toBe(false);

    const doors = slidingDoorDocuments(project, result, defaultCatalog);
    expect(doors.complete).toBe(true);
    expect(doors.fronts.map(({ frontId, side, systemId }) => ({ frontId, side, systemId }))).toEqual([
      { frontId: front.id, side: 'front', systemId: front.systemId },
      { frontId: rear.id, side: 'rear', systemId: rear.systemId },
    ]);
    expect(doors.cuts.filter(({ kind }) => kind === 'track')).toHaveLength(4);
    const fillings = doors.fronts.flatMap(({ leaves }) => leaves.flatMap(({ fillings }) => fillings));
    expect(new Set(fillings.map(({ label }) => label)).size).toBe(4);

    const scene = buildSceneModel(result, defaultCatalog);
    const rearLeaf = scene.leaves.find(({ frontId }) => frontId === rear.id);
    if (!rearLeaf) throw new Error('Brak tylnego skrzydła w podglądzie');
    const offsets = new Map<string, number>();
    const travel = slidingTarget(rearLeaf, scene.leaves, offsets, false);
    expect(Math.abs(travel)).toBeGreaterThan(0);
    for (const leaf of scene.leaves.filter(({ frontId }) => frontId === front.id)) offsets.set(leaf.id, 1000);
    expect(slidingTarget(rearLeaf, scene.leaves, offsets, false)).toBe(travel);
  });

  it('wymaga uzgodnionego mocowania do instrukcji i umieszcza je przed osadzeniem drzwi', () => {
    const { project, unit } = wardrobe();
    const draft = build(project, defaultCatalog);
    expect(draft.assemblyPlan.blockers[0]?.diagnosticKeys).toEqual(['sliding.twoSidedMounting']);
    expect(draft.diagnostics).toContainEqual(expect.objectContaining({ key: 'sliding.twoSidedMounting' }));
    unit.construction.twoSidedMounting = mountingNote;
    const work = build(structuredClone(project), defaultCatalog);
    expect(work.assemblyPlan.blockers).toEqual([]);
    const steps = work.assemblyPlan.steps;
    const stabilize = steps.findIndex(({ titleKey }) => titleKey === 'assembly.stabilizeTwoSided');
    const tracks = steps.filter(({ titleKey }) => titleKey === 'assembly.track');
    expect(stabilize).toBeGreaterThanOrEqual(0);
    expect(steps[stabilize]?.instruction).toContain(mountingNote);
    expect(stabilize).toBeLessThan(steps.findIndex(({ titleKey }) => titleKey === 'assembly.track'));
    expect(tracks.map(({ camera }) => camera.view)).toEqual(['front', 'front', 'rear', 'rear']);
  });

  it('ostrzega o tylnych zakładkach bez automatycznego przesuwania przegród dopasowanych do przodu', () => {
    const { project, rear } = wardrobe();
    rear.leafCount = 3;
    const result = build(project, defaultCatalog);
    const warning = result.diagnostics.find(
      ({ key, targets }) => key === 'partition.underOverlap' && targets.nodes?.includes(rear.id),
    );
    expect(warning?.params).toEqual({ side: 'rear', count: 2 });
    expect(warning?.fixes).toBeUndefined();
    expect(slidingDoorDocuments(project, result, defaultCatalog).orderWarnings).toContainEqual(
      expect.stringMatching(/SZ1 · tył.*zakładek/),
    );
  });

  it('opisuje stanowisko montażu pionowego bez odniesień do kątownika ściennego', () => {
    const { project, unit } = wardrobe();
    project.room = { ceilingH: 3500 };
    unit.construction.twoSidedMounting = mountingNote;
    unit.construction.assembly = {
      mode: 'upright',
      leftSpace: 800,
      rightSpace: 800,
      rearSpace: 800,
      rearWorkingDepth: 400,
      toolSpace: 60,
      siteReady: true,
    };
    const result = build(project, defaultCatalog);
    const manual = assemblyManualData(project, result, defaultCatalog);
    expect(manual.furniture[0]?.rearDoors).toBe(true);
    expect(manual.furniture[0]?.uprightStation).toContain('Uwzględnij opis uzgodnionego usztywnienia i mocowania.');
    expect(manual.furniture[0]?.uprightStation).not.toMatch(/kątownika|undefined/);
    expect(manual.steps.some(({ titleKey }) => titleKey === 'assembly.anchor')).toBe(false);
  });

  it('odrzuca głębokość mniejszą niż sumaryczny pas obu zestawów', () => {
    const { project, unit } = wardrobe();
    unit.dims.d = 180;
    const result = build(project, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toContainEqual(
      expect.objectContaining({ key: 'sliding.twoSidedDepth', params: { depth: 180, front: 95, rear: 95 } }),
    );
  });
});
