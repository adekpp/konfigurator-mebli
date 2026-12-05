/**
 * Testy danych katalogu. Każdy przypadek wskazuje źródło (klucz z `docs/research/` i URL w danych pozycji).
 * Wartości niezweryfikowane mają testy z prefiksem `assumption:` — przypinają bieżące założenie do czasu weryfikacji.
 */
import { describe, expect, it } from 'vitest';
import { CATALOG_SECTIONS, type CatalogMeta } from '@/core/catalog/types';
import { parseProject } from '@/core/model/validate';
import { r1aLikeProject } from '@/core/testing/fixtures';
import { CATALOG_VERSION, DEFAULT_CUTTING_SERVICE_ID, defaultCatalog } from './index';

const allEntries: CatalogMeta[] = CATALOG_SECTIONS.flatMap((s) => defaultCatalog.data[s] as readonly CatalogMeta[]);

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`brak pozycji katalogu: ${what}`);
  return value;
}

describe('katalog — zasady ADR 0005', () => {
  it('ładuje się i ma wersję', () => {
    expect(defaultCatalog.version).toBe(CATALOG_VERSION);
    expect(allEntries.length).toBeGreaterThan(15);
  });

  it('każda pozycja ma co najmniej jedno źródło https i jawną flagę verified', () => {
    for (const entry of allEntries) {
      expect(entry.sources.length, entry.id).toBeGreaterThan(0);
      expect(
        entry.sources.every((s) => s.url.startsWith('https://')),
        entry.id,
      ).toBe(true);
      expect(typeof entry.verified, entry.id).toBe('boolean');
    }
  });

  it('pozycje niezweryfikowane mają uwagę dla użytkownika', () => {
    for (const entry of allEntries.filter((e) => !e.verified)) {
      expect(entry.remarks, entry.id).toBeTruthy();
    }
  });

  it('lista niezweryfikowanych pozycji jest stabilna (zmiana musi być widoczna w przeglądzie PR)', () => {
    expect(defaultCatalog.unverified()).toEqual([
      'blum-antaro-mocowania', // #109 — mocowania dna, drewnianego tyłu i dystansów.
      'drazek-owalny-30x15', // #44 — projektowy rozstaw podpór i naddatek długości ogólnych gniazd końcowych
      'egger-h1145-st10-18', // masa powierzchniowa i grubość rzeczywista partii
      'egger-perfectsense-u999-pm-18', // #136 — masa i grubość partii.
      'egger-perfectsense-u999-pm-19',
      'egger-u708-st9-18',
      'egger-u708-st9-25',
      'gemini-18-zestaw', // #43 — skład zestawu na skrzydło
      'gtv-h45-mocowanie', // #94 — wkręty do płyty i rzeczywistego okucia
      'gwozdz-1.2x16', // #57 — rozmiar i rozstaw gwoździ pleców
      'hdf-3-bialy', // #57 — masa powierzchniowa z poradnika
      'hurtownia-ogolna', // #58 — parametry do potwierdzenia po wyborze hurtowni
      'katownik-meblowy', // #57 — model kątownika
      'konfirmat-7x50', // #56 — rozstaw łączników i głębokość otworu w czole
      'kronospan-8685-sm-16',
      'laguna-rama-gama', // #95 — seria archiwalna, dostępność i kompletacja.
      'laguna-rama-kliny-16',
      'laguna-rama-kliny-szklo',
      'laguna-rama-okucia',
      'laguna-rama-ramiak',
      'laguna-rama-tor-dolny',
      'laguna-rama-uchwyt',
      'minifix-15-m200', // #111 — rozstaw par i pasowanie kołków wymagają próby warsztatowej
      'mocowanie-scienne-2-katowniki', // #57 — model kątownika, wkręty do korpusu
      'mocowanie-toru-posadzka', // #114 — dobór do podłoża w miejscu realizacji.
      'mocowanie-toru-sufit',
      'pfleiderer-u11027-sd-18', // #136 — masa i grubość partii.
      'sevroll-gemini-18', // #43 — strefa torów, obrzeże wypełnienia
      'sevroll-gemini-18-focus-ii', // #43 — strefa torów, mocowania i wykończenie płyty.
      'sevroll-gemini-18-oaza', // #43 — strefa torów, mocowanie, dostępność profilu
      'system-32-podporki-d5', // #56 — głębokość otworów 12 mm
      'szklo-bezbarwne-4',
      'zaslepka-konfirmatu-biala', // #56 — model zaślepki
    ]);
  });
});

describe('płyty (research 02, [SKP2] [PFL] [EGG] [HDF1])', () => {
  const board = must(defaultCatalog.board('plyta-wiorowa-18-biala'), 'płyta 18');

  it('płyta wiórowa 18 mm: arkusz 2800×2070, tAct 18,0, E = 1600 N/mm²', () => {
    expect(board).toMatchObject({ kind: 'chipboard', tNom: 18, tAct: 18, sheet: { l: 2800, w: 2070 }, E: 1600 });
  });

  it('masa 11,7 kg/m² = 0,018 m × 650 kg/m³ (gęstość P2 18–19 mm, [SKP2])', () => {
    expect(board.kgM2).toBeCloseTo(0.018 * 650, 6);
  });

  it('assumption: HDF 3 mm ma ok. 2,7 kg/m² (gęstość > 900 kg/m³ z poradnika, [KB2]; #57)', () => {
    expect(must(defaultCatalog.board('hdf-3-bialy'), 'HDF')).toMatchObject({ tNom: 3, tAct: 3, kgM2: 2.7 });
  });

  it('assumption: DecoBoard P2 U11027 SD 18 mm używa górnej gęstości średniej z karty Pfleiderer', () => {
    expect(defaultCatalog.board('pfleiderer-u11027-sd-18')).toMatchObject({
      productLine: 'DecoBoard P2',
      decorCode: 'U11027 SD',
      sheet: { l: 2800, w: 2100 },
      tNom: 18,
      kgM2: 12.06,
      E: 1600,
    });
    expect(defaultCatalog.edgeBand('rehau-abs-u11027-sd-23x0.8')).toMatchObject({
      decorCode: 'U11027 SD',
      material: 'abs',
      w: 23,
      t: 0.8,
    });
  });

  it.each([18, 19])('PerfectSense U999 PM %i mm ma oklejane krawędzie i różne lica', (thickness) => {
    expect(defaultCatalog.board(`egger-perfectsense-u999-pm-${thickness}`)).toMatchObject({
      productLine: 'PerfectSense Premium Matt',
      decorCode: 'U999 PM',
      sheet: { l: 2800, w: 2070 },
      kind: 'mdf',
      tNom: thickness,
      interchangeableFaces: false,
    });
    expect(defaultCatalog.edgeBand('egger-abs-u999-pm-23x1')).toMatchObject({
      decorCode: 'U999 PM',
      material: 'abs',
      w: 23,
      t: 1,
    });
  });
});

describe('obrzeża (research 02, [REH] [OST2])', () => {
  it.each([
    ['abs-22x0.8-bialy', 22, 0.8],
    ['abs-22x2-bialy', 22, 2],
  ])('%s: %d × %d mm', (id, w, t) => {
    expect(defaultCatalog.edgeBand(id)).toMatchObject({ material: 'abs', w, t });
  });
});

describe('złącza i otwory', () => {
  it('konfirmat 7×50: otwór Ø7 na wylot z pogłębieniem Ø10, w czole Ø5 ([HETS] [WUR] [DKH])', () => {
    expect(defaultCatalog.connector('konfirmat-7x50')).toMatchObject({
      faceHole: { dia: 7, countersinkDia: 10 },
      edgeHole: { dia: 5 },
    });
  });

  it('assumption: konfirmat — 37 mm od końców, odstęp ≤ 224 mm, min. 2 na styk, otwór w czole 35 mm ([WW2]; #56)', () => {
    expect(defaultCatalog.connector('konfirmat-7x50')).toMatchObject({
      endOffset: 37,
      maxPitch: 224,
      minPerJoint: 2,
      edgeHole: { depth: 35 },
    });
  });

  it('System 32: Ø5, raster 32 mm, rzędy 37 mm, 4 podpórki na półkę ([W32] [HUS])', () => {
    expect(defaultCatalog.shelfPinSystem('system-32-podporki-d5')).toMatchObject({
      holeDia: 5,
      pitch: 32,
      rowOffset: { front: 37, back: 37 },
      pinsPerShelf: 4,
    });
  });

  it('assumption: System 32 — głębokość otworu 12 mm ([W32]: 12–14 mm; #56)', () => {
    expect(defaultCatalog.shelfPinSystem('system-32-podporki-d5')?.holeDepth).toBe(12);
  });

  it('podpórka Ø5: 12,5 kg na sztukę (Häfele 282.24.710, [HAF282])', () => {
    expect(defaultCatalog.item('podporka-polki-d5')).toMatchObject({ kind: 'shelfPin', d: 5, loadKg: 12.5 });
  });
});

describe('drążek (research 03, H4, T1, M1)', () => {
  it('drążek owalny 30×15 (pionowo: 15 szer. × 30 wys.) z podporą środkową Hettich', () => {
    expect(defaultCatalog.item('rura-drazka-owalna-30x15')).toMatchObject({ section: 'oval', w: 15, h: 30 });
    expect(defaultCatalog.item('podpora-drazka-srodkowa-hettich-41')).toMatchObject({ position: 'centre' });
  });

  it('assumption: krótki drążek na końcówkach ma projektową oś 41 mm, z podporą 9120560 pozostają 41 mm nad rurą (#44)', () => {
    expect(defaultCatalog.rail('drazek-owalny-30x15')).toMatchObject({
      axisBelowShelf: 41,
      lengthAllowance: 3,
      maxSpanWithoutSupport: 1000,
    });
    expect(defaultCatalog.item('podpora-drazka-srodkowa-hettich-41')).toMatchObject({
      topGap: 41,
      manufacturerCode: '9120560',
    });
  });
});

describe('Sevroll Gemini 18 (research 03, S1, K1)', () => {
  const gemini = must(defaultCatalog.slidingSystem('sevroll-gemini-18'), 'Gemini 18');

  it('płyta 18 mm, ≤ 50 kg na skrzydło, jedno wypełnienie', () => {
    expect(gemini).toMatchObject({ fillingT: 18, maxLeafKg: 50, maxFillingsPerLeaf: 1 });
  });

  it('assumption: krawędzie wypełnienia bez obrzeża (#43)', () => {
    expect(gemini.fillingEdges).toBe('none');
  });

  it('tory w odcinkach 1,70 / 2,35 / 3,00 / 4,05 / 6,00 m', () => {
    for (const id of [gemini.topTrackItemId, gemini.bottomTrackItemId]) {
      expect(defaultCatalog.item(id)).toMatchObject({ stockLengths: [1700, 2350, 3000, 4050, 6000] });
    }
  });

  it('assumption: wkręty torów i ich rozstaw wg Kallisto, s. 11 (#43)', () => {
    expect(gemini.trackScrews).toEqual({ itemId: 'wkret-3.5x16', endOffset: 50, pitchTop: 200, pitchBottom: 400 });
    expect(defaultCatalog.item('wkret-3.5x16')).toMatchObject({ fastener: 'screw', d: 3.5, l: 16 });
  });

  it('assumption: strefa torów 80 mm (tor podwójny: 79 mm nobilia N1, 77,2 mm Laguna L1), nic nad korpusem (#43)', () => {
    expect(gemini).toMatchObject({ trackZone: 80, aboveCarcass: 0 });
  });
});

describe('montaż i hurtownia', () => {
  it('assumption: plecy przybijane gwoździami 1,2×16; 2 kątowniki ścienne na mebel (#57)', () => {
    expect(defaultCatalog.item('gwozdz-1.2x16')).toMatchObject({ fastener: 'nail', d: 1.2, l: 16 });
    expect(defaultCatalog.wallFixing('mocowanie-scienne-2-katowniki')).toMatchObject({
      perUnit: 2,
      plugsIncluded: false,
    });
  });

  it('assumption: profil ogólny hurtowni — arkusz 2800×2070, rzaz 4,4, okrawanie 10, min. 240×100, ±1 mm (#58)', () => {
    const preset = must(defaultCatalog.cuttingService(DEFAULT_CUTTING_SERVICE_ID), 'profil hurtowni');
    expect(preset.profile).toMatchObject({
      presetId: DEFAULT_CUTTING_SERVICE_ID,
      sheet: { l: 2800, w: 2070 },
      kerf: 4.4,
      trim: 10,
      minPart: { long: 240, short: 100 },
      precision: 1,
      tolerance: 1,
      services: { cups: false, groove: false },
    });
  });

  it('preset profilu hurtowni można wstawić do projektu', () => {
    const preset = must(defaultCatalog.cuttingService(DEFAULT_CUTTING_SERVICE_ID), 'profil hurtowni');
    expect(parseProject({ ...r1aLikeProject(), cuttingService: preset.profile }).ok).toBe(true);
  });
});
