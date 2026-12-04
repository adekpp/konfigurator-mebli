import { describe, expect, it } from 'vitest';
import { applyCommand } from '@/core/edit/apply';
import { MAX_BODIES, MAX_TIERS } from '@/core/model/schema';
import { parseProject } from '@/core/model/validate';
import { presets } from '@/state/presets';
import { createAppStore } from '@/state/store';

describe('edycja korpusów', () => {
  it.each([presets.r1a, presets.r1b])(
    'dodaje puste korpusy zachowując konfigurację $name i jej historię',
    (project) => {
      const unit = project.units[0];
      const body = unit?.bodies[0];
      const tier = body?.tiers[0];
      if (!unit || !body || !tier) throw Error('Brak korpusu wzorca');
      const store = createAppStore(project);
      const { dispatch } = store.getState();
      const { undo, redo } = store.temporal.getState();
      dispatch({ type: 'addBody', unitId: unit.id });
      const two = store.getState().project;
      expect(two.units[0]?.bodies[0]).toBe(body);
      expect(two.nextId).toBe(project.nextId + 3);
      dispatch({ type: 'addTier', unitId: unit.id, bodyId: body.id });
      const withTop = store.getState().project;
      expect(withTop.units[0]?.bodies[0]?.tiers).toEqual([
        tier,
        {
          id: `n${two.nextId}`,
          height: { flex: 1 },
          interior: { id: `n${two.nextId + 1}`, kind: 'cell' },
        },
      ]);
      expect(withTop.units[0]?.bodies[1]).toBe(two.units[0]?.bodies[1]);
      expect(withTop.units[0]?.bodies[0]?.tiers[0]).toBe(tier);
      expect(withTop.units[0]?.fronts).toBe(unit.fronts);
      expect(withTop.units[0]?.overrides).toBe(unit.overrides);
      expect(parseProject(withTop).ok).toBe(true);
      undo();
      expect(store.getState().project).toEqual(two);
      undo();
      expect(store.getState().project).toEqual(project);
      redo(2);
      expect(store.getState().project).toEqual(withTop);
    },
  );

  it('respektuje limity liczby brył i poziomów z pliku projektu', () => {
    const store = createAppStore(presets.empty);
    const { dispatch } = store.getState();
    const unit = presets.empty.units[0];
    const body = unit?.bodies[0];
    if (!unit || !body) throw Error('Brak korpusu');
    for (let i = 1; i < MAX_BODIES; i++) dispatch({ type: 'addBody', unitId: unit.id });
    for (let i = 1; i < MAX_TIERS; i++) dispatch({ type: 'addTier', unitId: unit.id, bodyId: body.id });
    const full = store.getState().project;
    expect(parseProject(full).ok).toBe(true);
    expect(applyCommand(full, { type: 'addBody', unitId: unit.id })).toMatchObject({
      ok: false,
      refusal: { code: 'limitReached', params: { limit: MAX_BODIES } },
    });
    expect(applyCommand(full, { type: 'addTier', unitId: unit.id, bodyId: body.id })).toMatchObject({
      ok: false,
      refusal: { code: 'limitReached', params: { limit: MAX_TIERS } },
    });
    const otherBody = full.units[0]?.bodies[1];
    const otherTier = otherBody?.tiers[0];
    if (!otherTier) throw Error('Brak dodanego korpusu');
    expect(
      applyCommand(full, {
        type: 'setTierHeight',
        unitId: unit.id,
        bodyId: body.id,
        tierId: otherTier.id,
        height: { mm: 600 },
      }),
    ).toMatchObject({ ok: false, refusal: { code: 'tierNotFound' } });
  });
});
