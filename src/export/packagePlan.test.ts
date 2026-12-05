import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { defaultCatalog, loadCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { decodeProjectJson } from '@/core/model/file';
import { slidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { diagnosticFingerprint } from '@/core/validation/acceptance';
import { drillingDocuments } from '@/drawings/drilling';
import { materialInputs } from '@/nesting/materials';
import { nestMaterials } from '@/nesting/nestMaterials';
import { presets } from '@/state/presets';
import laguna from '../../fixtures/projects/M5-laguna-rama-gama.json';
import { PACKAGE_ASSETS, type PackageAsset } from './packageManifest';
import { preparePackagePlan } from './packagePlan';
import { composePackageZip } from './packageZip';
import { doorOrderForm, glazingOrder, slidingDoorCutSheets } from './slidingDoorFiles';

function packageInput(project = presets.r1a, catalog = defaultCatalog) {
  const design = build(project, catalog);
  return {
    project,
    design,
    catalog,
    doors: slidingDoorDocuments(project, design, catalog),
    layouts: nestMaterials(materialInputs(design.cutList, catalog, project.cuttingService)),
    exportedAt: '2026-12-04T17:00:00.000Z',
  };
}

describe('paczka produkcyjna projektu', () => {
  it('podaje szklarzowi każdą taflę z właściwym położeniem, wymiarem i zabezpieczeniem', () => {
    const parsed = decodeProjectJson(JSON.stringify(laguna));
    if (!parsed.ok) throw Error('Błąd projektu Laguna RAMA');
    const input = packageInput(parsed.project);
    const { doors } = input;
    expect(doors.complete).toBe(true);
    const plan = preparePackagePlan(input);
    const glazing = glazingOrder(doors);
    expect(glazing.count).toBe(2);
    expect(plan.textFiles['03_szklarz/lustra.csv']).toBe(glazing.csv);
    const rows = glazing.csv.trimEnd().split('\r\n').slice(1);
    expect(rows.map((row) => row.split(';').slice(2, 4))).toEqual([
      ['1', '2'],
      ['2', '1'],
    ]);
    expect(rows.map((row) => row.split(';').slice(7, 11))).toEqual([
      ['885', '1234', '4', '1'],
      ['885', '2145', '4', '1'],
    ]);
    expect(
      rows.every((row) => row.includes('Lustro') && row.includes('SAFE+') && row.includes('Krawędzie stępione')),
    ).toBe(true);
    const panels = Object.entries(plan.textFiles)
      .filter(([path]) => path.startsWith('01_hurtownia_plyt/'))
      .map(([, s]) => s)
      .join('\n');
    for (const leaf of doors.fronts[0]?.leaves ?? []) {
      for (const pane of leaf.fillings) {
        expect(panels.includes(pane.label)).toBe(pane.kind === 'board');
      }
    }
    const sections = doorOrderForm(doors).sections;
    expect(sections.at(-1)?.rows.map((row) => row.slice(1, 5))).toEqual([
      [1, 1, 876, 900],
      [1, 2, 885, 1234],
      [2, 1, 885, 2145],
    ]);
    expect(slidingDoorCutSheets(doors).find((sheet) => sheet.sheet === 'Wypełnienia')?.data).toHaveLength(4);
    expect(
      preparePackagePlan(packageInput(presets.r1a)).textFiles['03_szklarz/lustra.csv']?.trimEnd().split('\r\n'),
    ).toHaveLength(1);
  });
  it.each([presets.r1a, presets.r1b])(
    'zachowuje ścieżki, dane projektu oraz osobne CSV każdego materiału',
    (project) => {
      const input = packageInput(project);
      const plan = preparePackagePlan(input);
      const bytes = Uint8Array.of(0, 3, 127, 255);
      const assets: Partial<Record<PackageAsset, Uint8Array>> = {};
      for (const id of plan.binaries) assets[id] = bytes;
      const entries = unzipSync(composePackageZip(plan, assets));
      for (const path of Object.values(PACKAGE_ASSETS)) expect(entries[path]).toEqual(bytes);
      expect(Object.keys(entries).every((p) => /^[\w./-]+$/.test(p))).toBe(true);
      const read = (path: string) => {
        const file = entries[path];
        if (!file) throw new Error(`Brak ${path}`);
        return strFromU8(file);
      };
      const materials = Object.keys(entries).filter((path) => path.startsWith('01_hurtownia_plyt/formatki_'));
      expect(materials).toHaveLength(3);
      expect(materials.every((path) => read(path).split('\r\nMateriał;').length === 2)).toBe(true);
      expect(materials.flatMap((p) => [...read(p).matchAll(/\r\nMateriał;([^\r\n]+)/g)].map((m) => m[1]))).toEqual(
        expect.arrayContaining([expect.stringContaining('18 mm'), expect.stringContaining('3 mm')]),
      );
      expect(read('02_drzwi_przesuwne/a_zamowienie_na_wymiar.csv')).toContain(project.name);
      expect(read('04_okucia/lista_okuc.csv')).toContain('wkret-konfirmat-7x50');
      expect(read('03_szklarz/lustra.csv').trimEnd().split('\r\n')).toHaveLength(1);
      expect(decodeProjectJson(read('07_projekt/projekt.json'))).toMatchObject({ ok: true, project });
      const readme = read('00_PRZECZYTAJ_MNIE.txt');
      expect(readme).toContain(project.name);
      expect(readme).toContain('instrukcja_montazu.pdf');
      expect(readme).toContain('50 × 50 mm');
      expect(readme).toContain('100%');
      expect(readme).toContain('100 mm');
      expect(readme).toContain('Lista płyt i karty wierceń nie zawierają frezowania tych gniazd');
      for (const issue of input.design.diagnostics.filter((issue) => issue.key === 'catalog.unverified')) {
        expect(readme).toContain(`[${issue.params.id}]`);
      }
      expect(readme).not.toContain('sevroll-gemini-18-oaza');
    },
  );

  it.each([presets.r1a, presets.r3, presets.r6])('oddziela płyty frontów i zachowuje wszystkie formatki', (project) => {
    const input = packageInput(project);
    const { boards, textFiles } = preparePackagePlan(input);
    const frontPanels = input.design.panels
      .filter(({ role }) => ['drawerFacade', 'hingedLeft', 'hingedRight', 'slidingFilling'].includes(role))
      .map(({ key }) => key);
    expect(frontPanels.length).toBeGreaterThan(0);
    expect(boards.fronts.flatMap(({ partKeys }) => partKeys).sort()).toEqual(frontPanels.sort());
    expect([...boards.carcass, ...boards.fronts].flatMap(({ partKeys }) => partKeys).sort()).toEqual(
      input.design.cutList.flatMap(({ partKeys }) => partKeys).sort(),
    );
    const csv = Object.entries(textFiles).filter(([path]) => path.startsWith('01_hurtownia_plyt/formatki_'));
    for (const { labels } of boards.fronts) {
      for (const label of labels) {
        expect(csv.filter(([, contents]) => contents.includes(label)).map(([path]) => path)).toEqual([
          expect.stringContaining('/formatki_fronty_'),
        ]);
      }
    }
    if (project === presets.r1a) {
      expect(csv.find(([path]) => path.includes('/formatki_fronty_'))?.[1]).toContain(
        'Gniazda wózków Gemini 18 do uzgodnienia z wykonawcą',
      );
    }
  });

  it('Focus II C dostaje opis gniazd według instrukcji s. 1 powiązany z każdą płytą skrzydła', () => {
    const project = {
      ...presets.r1a,
      units: presets.r1a.units.map((unit) => ({
        ...unit,
        fronts: unit.fronts.map((front) =>
          front.kind === 'sliding' ? { ...front, systemId: 'sevroll-gemini-18-focus-ii' } : front,
        ),
      })),
    };
    const input = packageInput(project);
    const { boards, textFiles } = preparePackagePlan(input);
    const orderPath = '02_drzwi_przesuwne/c_gniazda_focus_ii.txt';
    const machiningOrder = textFiles[orderPath];
    expect(textFiles['00_PRZECZYTAJ_MNIE.txt']).toContain(orderPath);
    expect(machiningOrder).toContain('WD18C HI-TEC');
    expect(machiningOrder).toContain('lico A');
    expect(machiningOrder).toContain('40 mm, wysokość 32 mm i głębokość 11 mm');
    expect(machiningOrder).toContain('20191');
    const fillings = boards.fronts.flatMap(({ labels }) => labels);
    expect(fillings).toHaveLength(2);
    for (const label of fillings) expect(machiningOrder).toContain(`${label} · płyta 2120 × 788 × 18 mm`);
    const cards = drillingDocuments(input.design, input.catalog).cards.filter(({ label }) => fillings.includes(label));
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card.workshopNote).toContain('20191');
      expect(card.pattern.faces.every(({ holes }) => holes.length === 0)).toBe(true);
    }
    expect(boards.fronts.every(({ notes }) => notes.includes('20191'))).toBe(true);
    expect(boards.carcass.every(({ notes }) => !notes.includes('20191'))).toBe(true);
    const leafStep = input.design.assemblyPlan.steps.find(({ titleKey }) => titleKey === 'assembly.assembleLeaf');
    expect(leafStep?.instruction).toContain('20191');
    expect(leafStep?.instruction).toContain('kątownik MINI');
  });

  it('przy niewystarczającym prześwicie zachowuje produkcję i wyjaśnia pominięcie instrukcji', () => {
    const plan = preparePackagePlan(packageInput({ ...presets.r1a, room: { ceilingH: 2350 } }));
    expect(plan.binaries).not.toContain('assemblyManualPdf');
    expect(plan.binaries).toEqual(
      expect.arrayContaining(['cutListXlsx', 'doorOrderPdf', 'hardwareXlsx', 'drillingCardsPdf']),
    );
    expect(plan.textFiles['00_PRZECZYTAJ_MNIE.txt']).toContain('SZ1 — Przy wysokości sufitu 2350 mm');
    expect(plan.textFiles['00_PRZECZYTAJ_MNIE.txt']).not.toContain('Plik instrukcja_montazu.pdf');
  });

  it('oddziela korpus DecoBoard i fronty PerfectSense z wierceniem pod zawiasy Blum', () => {
    const carcass = 'pfleiderer-u11027-sd-18';
    const fronts = 'egger-perfectsense-u999-pm-18';
    const project = {
      ...presets.r3,
      units: presets.r3.units.map((unit) => ({
        ...unit,
        materials: {
          ...unit.materials,
          carcass,
          fronts,
          edgeThin: 'rehau-abs-u11027-sd-23x0.8',
          edgeThick: 'egger-abs-u999-pm-23x1',
        },
      })),
    };
    const input = packageInput(project);
    expect(input.design.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const { boards, textFiles } = preparePackagePlan(input);
    expect(boards.carcass.some((row) => row.boardId === carcass)).toBe(true);
    expect(boards.fronts).toEqual([
      expect.objectContaining({
        boardId: fronts,
        qty: 2,
        tNom: 18,
        D1: 'egger-abs-u999-pm-23x1',
        notes: 'Lico B przeznacz na widoczną stronę frontu.',
      }),
    ]);
    expect(input.design.bom.hardware).toEqual(
      expect.arrayContaining([expect.objectContaining({ itemId: 'blum-110-full', qty: 8 })]),
    );
    const doorPanels = input.design.panels.filter((panel) => panel.boardId === fronts);
    expect(doorPanels.flatMap((panel) => panel.machining.filter((h) => h.purpose === 'hingeCup'))).toHaveLength(8);
    expect(textFiles['00_PRZECZYTAJ_MNIE.txt']).toContain(`[${fronts}]`);
  });

  it('ignorowanie informacji w edytorze zachowuje użyte pozycje niezweryfikowane w README', () => {
    const input = packageInput();
    const unresolved = input.design.diagnostics.filter((issue) => issue.key === 'catalog.unverified');
    expect(unresolved.length).toBeGreaterThan(0);
    const project = { ...input.project, acceptedDiagnostics: unresolved.map(diagnosticFingerprint) };
    const plan = preparePackagePlan(packageInput(project));
    for (const issue of unresolved) expect(plan.textFiles['00_PRZECZYTAJ_MNIE.txt']).toContain(`[${issue.params.id}]`);
  });

  it('nie nadpisuje pliku CSV przy jednakowych nazwach dekorów i grubościach', () => {
    const data = structuredClone(defaultCatalog.data);
    for (const board of data.boards) board.decorCode = '../płyta / łóżko';
    const catalog = loadCatalog(data);
    const project = structuredClone(presets.r1a);
    const [unit] = project.units;
    if (!unit) throw Error('Brak szafy we wzorcu');
    unit.materials.shelves = 'egger-u708-st9-18';
    const plan = preparePackagePlan(packageInput(project, catalog));
    const paths = Object.keys(plan.textFiles).filter((p) => p.startsWith('01_hurtownia_plyt/'));
    expect(paths.sort()).toEqual([
      '01_hurtownia_plyt/formatki_fronty_plyta_lozko_18.csv',
      '01_hurtownia_plyt/formatki_plyta_lozko_18.csv',
      '01_hurtownia_plyt/formatki_plyta_lozko_18_2.csv',
      '01_hurtownia_plyt/formatki_plyta_lozko_3.csv',
    ]);
  });

  it('pomija dokumenty nieobecnych drzwi i odmawia zapisu niekompletnego archiwum', () => {
    const input = packageInput(presets.empty);
    const plan = preparePackagePlan(input);
    expect(plan.binaries).not.toContain('doorOrderPdf');
    expect(plan.textFiles['02_drzwi_przesuwne/a_zamowienie_na_wymiar.csv']).toBeUndefined();
    expect(plan.textFiles['00_PRZECZYTAJ_MNIE.txt']).toContain('Projekt nie zawiera drzwi');
    expect(() => composePackageZip(plan, {})).toThrow('01_hurtownia_plyt/formatki.xlsx');
    expect(() => preparePackagePlan({ ...input, layouts: [] })).toThrow('nie obejmuje wszystkich formatek');
  });

  it('odrzuca nieumieszczony element z etykietą oraz rzeczywiste nieobsługiwane wypełnienie z błędem silnika', () => {
    const input = packageInput();
    const [mat] = input.layouts;
    if (!mat) throw Error('Brak materiału we wzorcu');
    const sheet = { ...mat, unplaced: [{ id: 'key', label: 'SZ1-BP', width: 9999, height: 900, grainLocked: true }] };
    expect(() => preparePackagePlan({ ...input, layouts: [sheet] })).toThrow('SZ1-BP');
    const project = structuredClone(presets.r1a);
    const front = project.units[0]?.fronts[0];
    if (front?.kind !== 'sliding') throw Error('Brak drzwi we wzorcu');
    front.leaves = [{ fillings: [{ id: 'test-lustro', height: { flex: 1 }, kind: 'mirror' }] }];
    const invalid = packageInput(project);
    expect(invalid.design.diagnostics.some((issue) => issue.key === 'sliding.filling')).toBe(true);
    expect(() => preparePackagePlan(invalid)).toThrow(RangeError);
  });
});
