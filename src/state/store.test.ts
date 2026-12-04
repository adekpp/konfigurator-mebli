import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { startAutosave } from './autosave';
import { presets } from './presets';
import { createAppStore, createDesignSelector } from './store';

describe('stan projektu', () => {
  it('cofa wyłącznie projekt, także po zmianie wzorca', () => {
    const store = createAppStore(presets.r1a);
    const selectDesign = createDesignSelector(defaultCatalog);
    const design = selectDesign(store.getState());

    store.getState().setStep('slidingDoors');
    store.getState().setViewMode('front');
    expect(store.temporal.getState().pastStates).toHaveLength(0);
    expect(selectDesign(store.getState())).toBe(design);

    store.getState().replaceProject(presets.r1b);
    expect(store.getState().project.units[0]?.dims.w).toBe(2400);
    expect(selectDesign(store.getState())).not.toBe(design);

    store.temporal.getState().undo();
    expect(store.getState().project).toBe(presets.r1a);
    expect(selectDesign(store.getState())).toBe(design);
    expect(store.getState().ui.step).toBe('slidingDoors');
    expect(store.getState().ui.viewMode).toBe('front');

    store.temporal.getState().redo();
    expect(store.getState().project).toBe(presets.r1b);
  });

  it('odrzuca nieprawidłową komendę bez zapisu w historii', () => {
    const store = createAppStore(presets.r1a);
    store.getState().dispatch({ type: 'setUnitDims', unitId: 'n1', dims: { h: 20 } });
    expect(store.getState().project).toBe(presets.r1a);
    expect(store.getState().ui.refusal?.code).toBe('invalidCommand');
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });

  it('przechowuje ostatnie 200 zmian modelu', () => {
    const store = createAppStore(presets.r1a);
    for (let changed = 0; changed < 201; changed++) {
      store.getState().dispatch({ type: 'setUnitDims', unitId: 'n1', dims: { w: 1700 + changed } });
    }

    expect(store.temporal.getState().pastStates).toHaveLength(200);
    store.temporal.getState().undo(200);
    expect(store.getState().project.units[0]?.dims.w).toBe(1700);
  });
});

describe('autozapis', () => {
  afterEach(() => vi.useRealTimers());

  it('zapisuje jeden projekt po sekundzie od ostatniej zmiany i zapisuje cofnięcia', async () => {
    vi.useFakeTimers();
    const store = createAppStore(presets.r1a);
    const write = vi.fn(async () => {});
    const stop = startAutosave(store, write);

    store.getState().setStep('slidingDoors');
    await vi.advanceTimersByTimeAsync(1000);
    expect(write).not.toHaveBeenCalled();

    store.getState().dispatch({ type: 'setUnitDims', unitId: 'n1', dims: { w: 1610 } });
    await vi.advanceTimersByTimeAsync(500);
    store.getState().dispatch({ type: 'setUnitDims', unitId: 'n1', dims: { w: 1620 } });
    await vi.advanceTimersByTimeAsync(999);
    expect(write).not.toHaveBeenCalled();
    expect(store.getState().ui.saveStatus).toBe('pending');

    await vi.advanceTimersByTimeAsync(1);
    expect(write).toHaveBeenCalledExactlyOnceWith(store.getState().project);
    expect(store.getState().ui.saveStatus).toBe('saved');

    store.temporal.getState().undo();
    expect(store.getState().project.units[0]?.dims.w).toBe(1610);
    await vi.advanceTimersByTimeAsync(1000);
    expect(write).toHaveBeenNthCalledWith(2, store.getState().project);
    stop();
  });

  it('zapisuje następne zmiany po przejściowym błędzie bazy', async () => {
    vi.useFakeTimers();
    const store = createAppStore(presets.r1a);
    const write = vi.fn(async () => {}).mockRejectedValueOnce(new Error('Błąd zapisu'));
    const stop = startAutosave(store, write);

    store.getState().dispatch({ type: 'setUnitDims', unitId: 'n1', dims: { w: 1610 } });
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.getState().ui.saveStatus).toBe('unavailable');

    store.getState().dispatch({ type: 'setUnitDims', unitId: 'n1', dims: { w: 1620 } });
    await vi.advanceTimersByTimeAsync(1000);
    expect(write).toHaveBeenNthCalledWith(2, store.getState().project);
    expect(store.getState().ui.saveStatus).toBe('saved');
    stop();
  });
});
