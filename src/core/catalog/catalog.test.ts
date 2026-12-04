import { describe, expect, it } from 'vitest';
import { formatIssues } from '@/core/model/validate';
import { createCatalog, parseCatalogData } from './catalog';
import type { CatalogData } from './types';

const source = [{ url: 'https://example.com/karta.pdf', note: 'karta testowa' }];

function minimalData(): CatalogData {
  return {
    version: 'test',
    glass: [],
    hingeSystems: [],
    boards: [
      {
        id: 'plyta',
        name: 'Płyta',
        maker: 'Test',
        verified: true,
        sources: source,
        kind: 'chipboard',
        decor: 'biały',
        tNom: 18,
        tAct: 18.6,
        sheet: { l: 2800, w: 2070 },
        grain: true,
        kgM2: 11.7,
        E: 1600,
      },
    ],
    edgeBands: [],
    hardware: [
      {
        id: 'konfirmat',
        name: 'Konfirmat',
        maker: 'Test',
        verified: true,
        sources: source,
        unit: 'szt',
        kind: 'fastener',
        fastener: 'confirmat',
        d: 7,
        l: 50,
      },
      {
        id: 'zaslepka',
        name: 'Zaślepka',
        maker: 'Test',
        verified: false,
        sources: source,
        unit: 'szt',
        kind: 'cap',
        forItemId: 'konfirmat',
        remarks: 'do sprawdzenia',
      },
    ],
    connectors: [
      {
        id: 'zlacze',
        name: 'Złącze',
        maker: 'Test',
        verified: true,
        sources: source,
        kind: 'confirmat',
        screwItemId: 'konfirmat',
        capItemId: 'zaslepka',
        endOffset: 37,
        maxPitch: 224,
        minPerJoint: 2,
        faceHole: { dia: 7, countersinkDia: 10 },
        edgeHole: { dia: 5, depth: 35 },
      },
    ],
    shelfPins: [],
    rails: [],
    drawerSystems: [],
    slidingSystems: [],
    wallFixings: [],
    cuttingServices: [],
  };
}

function issuesOf(data: unknown): string[] {
  const result = parseCatalogData(data);
  return result.ok ? [] : formatIssues(result.issues);
}

describe('katalog — walidacja i wyszukiwanie', () => {
  it('poprawne dane przechodzą; wyszukiwanie po id i lista niezweryfikowanych', () => {
    const parsed = parseCatalogData(minimalData());
    if (!parsed.ok) throw new Error(formatIssues(parsed.issues).join('\n'));
    const catalog = createCatalog(parsed.value);
    expect(catalog.board('plyta')?.tAct).toBe(18.6);
    expect(catalog.find('zlacze')?.section).toBe('connectors');
    expect(catalog.find('brak')).toBeUndefined();
    expect(catalog.item('plyta')).toBeUndefined();
    expect(catalog.unverified()).toEqual(['zaslepka']);
  });

  it('wymaga źródła https dla każdej pozycji', () => {
    const data = minimalData();
    const board = data.boards[0];
    if (!board) throw new Error('brak płyty');
    expect(issuesOf({ ...data, boards: [{ ...board, sources: [] }] })).toEqual([
      'boards[0].sources: Za mało elementów (min. 1)',
    ]);
    expect(issuesOf({ ...data, boards: [{ ...board, sources: [{ url: 'http://x.pl' }] }] })).toEqual([
      'boards[0].sources[0].url: Źródło musi być adresem https://',
    ]);
  });

  it('wymaga jawnej flagi verified', () => {
    const data = minimalData();
    const { verified: _v, ...board } = data.boards[0] ?? ({} as never);
    expect(issuesOf({ ...data, boards: [board] })).toEqual(['boards[0].verified: Brak wymaganego pola']);
  });

  it('id są unikalne w całym katalogu', () => {
    const data = minimalData();
    const connector = data.connectors[0];
    if (!connector) throw new Error('brak złącza');
    expect(issuesOf({ ...data, connectors: [{ ...connector, id: 'plyta' }] })).toEqual([
      'connectors[0].id: Identyfikator „plyta” powtarza się (pierwsze użycie: boards[0])',
    ]);
  });

  it('preset hurtowni: presetId w profilu musi być równy id presetu', () => {
    const profile = {
      presetId: 'inny',
      name: 'Hurtownia testowa',
      sheet: { l: 2800, w: 2070 },
      kerf: 4.4,
      trim: 10,
      minPart: { long: 240, short: 100 },
      precision: 1,
      tolerance: 1,
      bandAllowance: 30,
      services: { cups: false, groove: false },
    };
    const preset = { id: 'hurtownia', name: 'Hurtownia', maker: 'Test', verified: true, sources: source, profile };
    expect(issuesOf({ ...minimalData(), cuttingServices: [preset] })).toEqual([
      'cuttingServices[0].profile.presetId: presetId „inny” różni się od id presetu „hurtownia”',
    ]);
    expect(
      issuesOf({ ...minimalData(), cuttingServices: [{ ...preset, profile: { ...profile, presetId: 'hurtownia' } }] }),
    ).toEqual([]);
  });

  it('odwołania wskazują istniejące pozycje właściwego rodzaju', () => {
    const data = minimalData();
    const connector = data.connectors[0];
    if (!connector) throw new Error('brak złącza');
    expect(issuesOf({ ...data, connectors: [{ ...connector, screwItemId: 'zaslepka', capItemId: 'nie-ma' }] })).toEqual(
      [
        'connectors[0].screwItemId: Pozycja „zaslepka” ma rodzaj cap, oczekiwano fastener/confirmat',
        'connectors[0].capItemId: Brak pozycji okuć „nie-ma”',
      ],
    );
  });
});
