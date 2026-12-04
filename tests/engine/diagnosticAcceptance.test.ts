import { describe, expect, it } from 'vitest';
import type { Diagnostic } from '@/core/engine/types';
import { decodeProjectJson, encodeProjectFile } from '@/core/model/file';
import { r1aLikeProject } from '@/core/testing/fixtures';
import { activeDiagnostics, diagnosticFingerprint } from '@/core/validation/acceptance';
import { createAppStore } from '@/state/store';

const warning: Diagnostic = {
  ruleId: 'shelf.sag',
  severity: 'warning',
  key: 'shelf.sag',
  params: { span: 773, limit: 740.4 },
  targets: { parts: ['n1/n2.n3/div:n9', 'n1/n2.n3/div:n16'], nodes: ['n5', 'n11'] },
};

describe('akceptacja diagnostyk', () => {
  it('ignoruje kolejność parametrów i wskazanych elementów, ale odróżnia ich wartość lub inny element', () => {
    const reordered = {
      ...warning,
      params: { limit: 740.4, span: 773 },
      targets: { parts: ['n1/n2.n3/div:n16', 'n1/n2.n3/div:n9'], nodes: ['n11', 'n5', 'n5'] },
    };
    const fingerprint = diagnosticFingerprint(warning);
    expect(diagnosticFingerprint(reordered)).toBe(fingerprint);
    expect(diagnosticFingerprint({ ...warning, params: { ...warning.params, span: 774 } })).not.toBe(fingerprint);
    expect(diagnosticFingerprint({ ...warning, targets: { parts: ['n1/n2.n3/div:n10'] } })).not.toBe(fingerprint);
  });

  it('zapisuje akceptację w pliku, respektuje cofanie i przywraca ostrzeżenie po zmianie warunków', () => {
    const store = createAppStore(r1aLikeProject());
    const fingerprint = diagnosticFingerprint(warning);
    const ignore = { type: 'setDiagnosticAccepted', fingerprint, accepted: true } as const;
    store.getState().dispatch(ignore);
    const accepted = store.getState().project;
    expect(activeDiagnostics(accepted, [warning])).toEqual([]);

    store.getState().dispatch(ignore);
    expect(store.getState().project).toBe(accepted);
    expect(store.temporal.getState().pastStates).toHaveLength(1);

    const archived = decodeProjectJson(JSON.stringify(encodeProjectFile(accepted, 'test')));
    if (!archived.ok) throw new Error('Zapis projektu nie otworzył się');
    expect(activeDiagnostics(archived.project, [warning])).toEqual([]);
    const longer = { ...warning, params: { ...warning.params, span: 780 } };
    expect(activeDiagnostics(archived.project, [warning, longer])).toEqual([longer]);

    store.temporal.getState().undo();
    expect(activeDiagnostics(store.getState().project, [warning])).toEqual([warning]);
    store.temporal.getState().redo();
    store.getState().dispatch({ ...ignore, accepted: false });
    expect(store.getState().project).not.toHaveProperty('acceptedDiagnostics');
    expect(activeDiagnostics(store.getState().project, [warning])).toEqual([warning]);
  });

  it('nie ukrywa błędu nawet z dopasowaną akceptacją wpisaną w pliku', () => {
    const error = { ...warning, severity: 'error' } as const;
    const acceptedDiagnostics = [diagnosticFingerprint(warning), diagnosticFingerprint(error)];
    expect(activeDiagnostics({ acceptedDiagnostics }, [warning, error])).toEqual([error]);
  });
});
