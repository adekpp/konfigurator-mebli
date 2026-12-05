import { describe, expect, it } from 'vitest';
import { r1aLikeProject, TEST_CUTTING_SERVICE } from '@/core/testing/fixtures';
import { decodeProjectFile, decodeProjectJson, encodeProjectFile, PROJECT_FILE_FORMAT } from './file';
import { MIGRATIONS, type MigrationRegistry, migrate } from './migrations';
import { SCHEMA_VERSION } from './schema';

describe('koperta pliku projektu', () => {
  it('zapis → JSON → odczyt daje ten sam projekt', () => {
    const project = r1aLikeProject();
    const text = JSON.stringify(encodeProjectFile(project, '0.1.0'));
    const result = decodeProjectJson(text);
    expect(result).toStrictEqual({ ok: true, project, migratedFrom: null });
  });

  it('koperta zawiera format, wersje i projekt', () => {
    const file = encodeProjectFile(r1aLikeProject(), '0.1.0');
    expect(file).toMatchObject({
      format: PROJECT_FILE_FORMAT,
      schemaVersion: SCHEMA_VERSION,
      catalogVersion: 'test',
      appVersion: '0.1.0',
    });
  });

  it('odrzuca tekst, który nie jest JSON-em', () => {
    expect(decodeProjectJson('{nie json')).toEqual({ ok: false, error: { kind: 'notJson' } });
  });

  it('odrzuca plik innego programu', () => {
    const result = decodeProjectFile({ format: 'inny-program', project: {} });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('notProjectFile');
  });

  it('odrzuca plik z nowszej wersji schematu', () => {
    const version = SCHEMA_VERSION + 1;
    const file = { ...encodeProjectFile(r1aLikeProject(), '9.0.0'), schemaVersion: version };
    expect(decodeProjectFile(file)).toEqual({
      ok: false,
      error: { kind: 'newerVersion', version, supported: SCHEMA_VERSION },
    });
  });

  it('odrzuca plik, dla którego brakuje kroku migracji', () => {
    const file = { ...encodeProjectFile(r1aLikeProject(), '0.0.1'), schemaVersion: 0 };
    expect(decodeProjectFile(file)).toEqual({ ok: false, error: { kind: 'missingStep', from: 0 } });
  });

  it('zgłasza uszkodzony projekt ze ścieżką błędu', () => {
    const file = encodeProjectFile(r1aLikeProject(), '0.1.0');
    const damaged = JSON.parse(JSON.stringify(file));
    damaged.project.units[0].dims.w = -1;
    const result = decodeProjectFile(damaged);
    expect(result.ok).toBe(false);
    if (!result.ok && result.error.kind === 'invalidProject') {
      expect(result.error.issues).toContainEqual({ path: 'units[0].dims.w', message: 'Wartość musi być ≥ 100' });
    } else {
      throw new Error('oczekiwano błędu invalidProject');
    }
  });
});

describe('łańcuch migracji', () => {
  it('otwiera projekt z v4, zachowując istniejący pojedynczy drążek bez zmian', () => {
    const current = r1aLikeProject();
    const file = {
      ...encodeProjectFile(current, '0.0.0'),
      schemaVersion: 4,
      project: { ...current, schemaVersion: 4 },
    };
    expect(decodeProjectFile(file)).toEqual({ ok: true, project: current, migratedFrom: 4 });
  });

  it('otwiera projekt z v3 i zachowuje domyślne drzwi od przodu', () => {
    const current = r1aLikeProject();
    const file = {
      ...encodeProjectFile(current, '0.0.0'),
      schemaVersion: 3,
      project: { ...current, schemaVersion: 3 },
    };
    expect(decodeProjectFile(file)).toEqual({ ok: true, project: current, migratedFrom: 3 });
  });

  it('zachowuje akceptacje z v2 i domyślną orientację materiału formatki', () => {
    const current = { ...r1aLikeProject(), acceptedDiagnostics: ['[test]'] };
    const file = {
      ...encodeProjectFile(current, '0.0.0'),
      schemaVersion: 2,
      project: { ...current, schemaVersion: 2 },
    };
    expect(decodeProjectFile(file)).toStrictEqual({ ok: true, project: current, migratedFrom: 2 });
  });

  it('otwiera plik v1 bez wpisów akceptacji po migracji do bieżącego schematu', () => {
    const current = r1aLikeProject();
    const file = {
      ...encodeProjectFile(current, '0.0.0'),
      schemaVersion: 1,
      project: { ...current, schemaVersion: 1 },
    };
    expect(decodeProjectFile(file)).toStrictEqual({ ok: true, project: current, migratedFrom: 1 });
  });

  it('po sztucznym kroku v0 → v1 stosuje bieżący łańcuch migracji', () => {
    // Wersja „0” (sztuczna): projekt wskazywał profil hurtowni identyfikatorem, jak w pierwszym szkicu modelu.
    const { cuttingService: _profile, ...rest } = r1aLikeProject();
    const v0 = { ...rest, schemaVersion: 0, cuttingServiceId: 'generic-pl' };
    const registry: MigrationRegistry = {
      ...MIGRATIONS,
      0: ({ cuttingServiceId: _id, ...p }) => ({ ...p, schemaVersion: 1, cuttingService: TEST_CUTTING_SERVICE }),
    };
    const file = {
      format: PROJECT_FILE_FORMAT,
      schemaVersion: 0,
      catalogVersion: 'test',
      appVersion: '0.0.1',
      project: v0,
    };
    const result = decodeProjectFile(file, { migrations: registry });
    expect(result).toStrictEqual({ ok: true, project: r1aLikeProject(), migratedFrom: 0 });
  });

  it('stosuje kroki po kolei', () => {
    const registry: MigrationRegistry = {
      1: (p) => ({ ...p, schemaVersion: 2, log: [...(p.log as string[]), '1→2'] }),
      2: (p) => ({ ...p, schemaVersion: 3, log: [...(p.log as string[]), '2→3'] }),
      3: (p) => ({ ...p, schemaVersion: 4, log: [...(p.log as string[]), '3→4'] }),
    };
    expect(migrate({ schemaVersion: 1, log: [] }, 1, 4, registry)).toEqual({
      ok: true,
      raw: { schemaVersion: 4, log: ['1→2', '2→3', '3→4'] },
    });
    expect(migrate({ schemaVersion: 3, log: [] }, 3, 4, registry)).toEqual({
      ok: true,
      raw: { schemaVersion: 4, log: ['3→4'] },
    });
  });

  it('wykrywa krok, który nie podniósł wersji, i krok, który rzucił wyjątek', () => {
    const forgetful: MigrationRegistry = { 1: (p) => ({ ...p }) };
    expect(migrate({ schemaVersion: 1 }, 1, 2, forgetful)).toEqual({
      ok: false,
      error: { kind: 'stepFailed', from: 1, message: 'krok nie ustawił schemaVersion = 2' },
    });
    const throwing: MigrationRegistry = {
      1: () => {
        throw new Error('brak pola units');
      },
    };
    expect(migrate({ schemaVersion: 1 }, 1, 2, throwing)).toEqual({
      ok: false,
      error: { kind: 'stepFailed', from: 1, message: 'brak pola units' },
    });
  });

  it('nie modyfikuje danych wejściowych', () => {
    const input = Object.freeze({ schemaVersion: 1, log: Object.freeze([]) as unknown as string[] });
    const registry: MigrationRegistry = { 1: (p) => ({ ...p, schemaVersion: 2 }) };
    expect(migrate(input, 1, 2, registry)).toEqual({ ok: true, raw: { schemaVersion: 2, log: [] } });
    expect(input).toEqual({ schemaVersion: 1, log: [] });
  });
});
