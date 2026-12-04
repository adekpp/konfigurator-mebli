import { describe, expect, it } from 'vitest';
import { applyCommand } from '@/core/edit/apply';
import type { EditCommand } from '@/core/edit/commands';
import { checkRemoveTier, checkTopTier } from '@/core/edit/topTiers';
import { solveModules } from '@/core/engine/layout/modules';
import { decodeProjectFile, encodeProjectFile } from '@/core/model/file';
import type { FurnitureUnit, Project } from '@/core/model/schema';
import { presets } from './presets';
import { createAppStore } from './store';

function edit(project: Project, command: EditCommand): Project {
  const result = applyCommand(project, command);
  if (!result.ok) throw Error(JSON.stringify(result.refusal));
  return result.project;
}

function reload(project: Project): Project {
  const result = decodeProjectFile(JSON.parse(JSON.stringify(encodeProjectFile(project, 'test'))));
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.project;
}

function first<T>(items: readonly T[]): T {
  if (items[0] === undefined) throw Error('Brak elementu wzorca');
  return items[0];
}

function heights(unit: FurnitureUnit) {
  const solved = solveModules(unit, 1);
  expect(solved.diagnostics).toEqual([]);
  return solved.modules.map(({ bounds }) => bounds.max.y - bounds.min.y);
}

const original = presets.r1a;
const unit = first(original.units);
const body = first(unit.bodies);
const ids = { unitId: unit.id, bodyId: body.id };

describe('dodawanie i usuwanie nadstawki', () => {
  it.each(['keep', 'grow'] as const)('zachowuje lub zwiększa wysokość, zapisuje i cofa usunięcie (%s)', (mode) => {
    const height = 400;
    const total = mode === 'grow' ? 2700 : 2300;
    expect(checkTopTier(unit, body.id, height, mode, 1)).toEqual({ ok: true, totalHeight: total });
    const added = edit(original, { type: 'addTopTier', ...ids, height, mode });
    const saved = reload(added);
    const current = first(saved.units);
    expect(heights(current)).toEqual([total - 400, 400]);
    expect(current.fronts).toEqual(unit.fronts);
    const tierId = `n${original.nextId}`;
    expect(checkRemoveTier(current, body.id, tierId, 1)).toEqual({ ok: true, totalHeight: 2300 });
    const store = createAppStore(saved);
    store.getState().dispatch({ type: 'removeTier', ...ids, tierId });
    expect(store.getState().project.units).toEqual(original.units);
    expect(store.getState().project.nextId).toBe(original.nextId + 2);
    store.temporal.getState().undo();
    expect(store.getState().project).toEqual(saved);
    store.temporal.getState().redo();
    expect(reload(store.getState().project).units).toEqual(original.units);
  });

  it('przelicza usunięcie według aktualnej wysokości i także po przełączeniu na proporcję', () => {
    const added = edit(original, { type: 'addTopTier', ...ids, height: 400, mode: 'grow' });
    const tierId = `n${original.nextId}`;
    const changed = edit(added, { type: 'setTierHeight', ...ids, tierId, height: { mm: 600 } });
    expect(heights(first(changed.units))).toEqual([2100, 600]);
    expect(first(edit(changed, { type: 'removeTier', ...ids, tierId }).units).dims.h).toBe(2100);
    const flex = edit(added, { type: 'setTierHeight', ...ids, tierId, height: { flex: 1 } });
    expect(first(edit(flex, { type: 'removeTier', ...ids, tierId }).units).dims.h).toBe(1350);
  });

  it.each(['keep', 'grow'] as const)('obsługuje całkowicie stałe stosy i wspólną wysokość brył (%s)', (mode) => {
    const current: FurnitureUnit = structuredClone(first(presets.r2.units));
    for (const [i, column] of current.bodies.entries()) {
      column.tiers.forEach((tier, t) => {
        tier.height = { mm: (i === 0 ? [1800, 600] : [1600, 800])[t] ?? 0 };
      });
    }
    const project = { ...presets.r2, units: [current] };
    const selected = { unitId: current.id, bodyId: first(current.bodies).id };
    const added = edit(project, { type: 'addTopTier', ...selected, height: 400, mode });
    expect(heights(first(added.units))).toEqual(
      mode === 'grow' ? [1800, 600, 400, 1600, 1200] : [1800, 200, 400, 1600, 800],
    );
    const restored = edit(reload(added), { type: 'removeTier', ...selected, tierId: `n${project.nextId}` });
    expect(restored.units).toEqual(project.units);
  });

  it('zachowuje obecny gabaryt przy usunięciu nadstawki o zmienionej wysokości 399,5 mm', () => {
    const project = { ...original, cuttingService: { ...original.cuttingService, precision: 0.5 as const } };
    const added = edit(project, { type: 'addTopTier', ...ids, height: 400, mode: 'grow' });
    const tierId = `n${project.nextId}`;
    const changed = edit(added, { type: 'setTierHeight', ...ids, tierId, height: { mm: 399.5 } });
    expect(checkRemoveTier(first(changed.units), body.id, tierId, 0.5)).toEqual({
      ok: true,
      totalHeight: 2700,
      keptHeight: true,
    });
    const restored = first(edit(reload(changed), { type: 'removeTier', ...ids, tierId }).units);
    expect(heights(restored)).toEqual([2700]);
  });

  it('zachowuje wyższy gabaryt, kiedy po dodaniu usztywniono dolny poziom sąsiedniej bryły', () => {
    const r2 = first(presets.r2.units);
    const selected = { unitId: r2.id, bodyId: first(r2.bodies).id };
    const added = edit(presets.r2, { type: 'addTopTier', ...selected, height: 400, mode: 'grow' });
    const right = r2.bodies[1];
    if (!right) throw Error('Brak drugiej bryły');
    const changed = edit(added, {
      type: 'setTierHeight',
      unitId: r2.id,
      bodyId: right.id,
      tierId: first(right.tiers).id,
      height: { mm: 2550 },
    });
    const tierId = `n${presets.r2.nextId}`;
    expect(heights(first(changed.units))).toEqual([1800, 600, 400, 2550, 250]);
    expect(checkRemoveTier(first(changed.units), selected.bodyId, tierId, 1)).toEqual({
      ok: true,
      totalHeight: 2800,
      keptHeight: true,
    });
    expect(heights(first(edit(changed, { type: 'removeTier', ...selected, tierId }).units))).toEqual([
      1800, 1000, 2550, 250,
    ]);
  });

  it('po otwarciu starego pliku odzyskuje wysokość bez usuwania danych sąsiada', () => {
    const source = reload(presets.r2);
    const current = first(source.units);
    const left = first(current.bodies);
    const right = current.bodies[1];
    if (!right) throw Error('Brak prawej bryły');
    const top = right.tiers[1];
    if (!top) throw Error('Brak nadstawki');
    const prefix = `${current.id}/${right.id}.${top.id}/`;
    const other = `${current.id}/${left.id}.${first(left.tiers).id}/side:L`;
    const covered = top.interior.kind === 'split' ? first(top.interior.children).id : top.interior.id;
    const fingerprint = (parts: string[], nodes: string[]) =>
      JSON.stringify(['test', 'warning', 'test', [], parts, nodes]);
    const unrelated = fingerprint([other], [left.id]);
    const project: Project = {
      ...source,
      acceptedDiagnostics: [
        unrelated,
        fingerprint([], [covered]),
        fingerprint([`${prefix}side:L`], []),
        fingerprint([], ['hinged-covered']),
        'legacy',
      ],
      units: [
        {
          ...current,
          overrides: { [`${prefix}side:L`]: { grain: false }, [other]: { grain: true } },
          fronts: [
            ...current.fronts,
            {
              kind: 'hinged',
              id: 'hinged-covered',
              covers: covered,
              leaves: 1,
              style: 'overlay',
              hingeSystemId: 'blum-110',
            },
          ],
        },
      ],
    };
    const saved = reload(edit(project, { type: 'removeTier', unitId: current.id, bodyId: right.id, tierId: top.id }));
    const changed = first(saved.units);
    expect(saved.acceptedDiagnostics).toEqual([unrelated, 'legacy']);
    expect(changed.dims.h).toBe(2400);
    expect(heights(changed)).toEqual([1800, 600, 2400]);
    expect(changed.fronts).toEqual(current.fronts.filter((f) => f.kind !== 'sliding' || f.tierId !== top.id));
    expect(changed.overrides).toEqual({ [other]: { grain: true } });
  });

  it('odrzuca niewykonalne zmiany i pozwala zachować pomierzoną wysokość wnęki', () => {
    const niche = first(presets.r4.units);
    const nicheBody = first(niche.bodies);
    expect(checkTopTier(niche, nicheBody.id, 350, 'grow', 1)).toMatchObject({
      ok: false,
      refusal: { code: 'tierNicheHeight' },
    });
    const measured = first(
      edit(
        { ...presets.r4, units: [{ ...niche, dims: { ...niche.dims, h: 2200 } }] },
        { type: 'addTopTier', unitId: niche.id, bodyId: nicheBody.id, height: 350, mode: 'keep' },
      ).units,
    );
    expect(heights(measured).slice(0, 2)).toEqual([2040, 350]);
    expect(measured.fronts).toEqual(niche.fronts);
    expect(checkRemoveTier(niche, nicheBody.id, first(nicheBody.tiers).id, 1)).toMatchObject({
      ok: false,
      refusal: { code: 'tierBase' },
    });
    expect(checkTopTier(unit, body.id, 1201, 'grow', 1)).toMatchObject({
      ok: false,
      refusal: { code: 'tierUnitHeight' },
    });
    expect(checkTopTier(unit, body.id, 2300, 'keep', 1)).toMatchObject({
      ok: false,
      refusal: { code: 'tierSpace' },
    });
    expect(checkTopTier(unit, body.id, 100.1, 'keep', 1)).toMatchObject({ ok: false, refusal: { code: 'tierHeight' } });
    const r2 = first(presets.r2.units);
    expect(checkTopTier(r2, first(r2.bodies).id, 601, 'keep', 1)).toMatchObject({
      ok: false,
      refusal: { code: 'tierStackFit' },
    });
  });
});
