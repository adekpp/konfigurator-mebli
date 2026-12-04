// Katalog Blum 2024/25: jedna para prowadnic 578M na szufladę, odmiany kolorystyczne jedwabiście białe.
const catalogue = (page: number) => ({
  url: `https://publications.blum.com/2024/catalogue/pl/${page}/`,
  note: `Katalog Blum 2024/25, s. ${page}.`,
});
const source = [catalogue(298), catalogue(302)];
const catalogueEntry = { maker: 'Blum', verified: true, sources: source };
// Tabela 578M, wariant A (wkręt do płyty 4 × 15). Punkt 19 mm jest opcjonalny.
const mountings = [
  [270, [37, 115, 133]],
  [300, [37, 133, 165]],
  [350, [37, 133, 165]],
  [400, [37, 165, 229]],
  [450, [37, 165, 261]],
  [500, [37, 261, 293]],
  [550, [37, 261, 293]],
  [600, [37, 261, 293]],
] as const;
const classes = ['M', 'K'] as const;
const runnerId = (nl: number) => `blum-578-${nl}`;
const sidesId = (c: string, nl: number) => `blum-378-${c.toLowerCase()}-${nl}`;
const component = (id: string, name: string, manufacturerCode: string, unit: 'kpl' | 'szt') => ({
  ...catalogueEntry,
  id,
  name,
  manufacturerCode,
  unit,
  kind: 'drawerComponent',
});
export const blumDrawerHardware = [
  ...mountings.map(([nl]) => ({
    ...catalogueEntry,
    id: runnerId(nl),
    name: `Prowadnice TANDEMBOX BLUMOTION 30 kg, L/P, ${nl} mm`,
    manufacturerCode: `578.${nl}1M`,
    kind: 'drawerRunnerPair',
    unit: 'kpl',
  })),
  ...classes.flatMap((c) =>
    mountings.map(([nl]) =>
      component(
        sidesId(c, nl),
        `Komplet stalowych boków TANDEMBOX ${c}, ${nl} mm, z zaślepkami`,
        `378${c}${nl}2SA`,
        'kpl',
      ),
    ),
  ),
  ...classes.flatMap((c) => [
    component(
      `blum-z30-${c.toLowerCase()}`,
      `Uchwyty tylnej ścianki ${c}, para lewy/prawy`,
      c === 'M' ? 'Z30M000S.04' : 'Z30K000S',
      'kpl',
    ),
    component(
      `blum-zif71-${c.toLowerCase()}`,
      `Komplet mocowań frontu wewnętrznego ${c} z wkrętami i mocowaniem uchwytu`,
      `ZIF.71${c}0`,
      'kpl',
    ),
  ]),
  component('blum-zif80m5', 'Uchwyt frontu wewnętrznego bez zabieraka', 'ZIF.80M5', 'szt'),
  {
    ...catalogueEntry,
    id: 'blum-z31l1036a',
    name: 'Front wewnętrzny aluminiowy do przycięcia, jedwabiście biały',
    manufacturerCode: 'Z31L1036A',
    kind: 'profile',
    role: 'drawerInnerFront',
    stockLengths: [1036],
    unit: 'szt',
  },
  {
    id: 'wkret-4x15-tandembox',
    name: 'Wkręt do płyty do mocowania prowadnicy 578M, Ø4 × 15 mm',
    maker: 'Według specyfikacji Blum',
    verified: true,
    sources: [catalogue(334)],
    kind: 'fastener',
    fastener: 'screw',
    d: 4,
    l: 15,
    unit: 'szt',
  },
  {
    id: 'blum-antaro-mocowania',
    name: 'Mocowania drewnianego tyłu, dna i ewentualnych dystansów TANDEMBOX',
    maker: 'Według doboru wykonawcy',
    verified: false,
    remarks:
      'Dobierz wkręty do otworów zakupionych boków i uchwytów tylnych oraz do grubości płyt. Dla dystansów dobierz osobne mocowanie dystans–korpus.',
    sources: [
      {
        url: 'https://www.blum.com/file/me145106_ma_dok_bau?country=pl&language=pl',
        note: 'Rysunki 1–4. Montaż ścianki i dna przez właściwe otwory.',
      },
    ],
    kind: 'drawerMountingFixings',
    unit: 'kpl',
  },
];
export const blumDrawerSystems = classes.map((c) => ({
  ...catalogueEntry,
  id: `blum-tandembox-antaro-${c.toLowerCase()}`,
  name: `Blum TANDEMBOX antaro ${c} · BLUMOTION 30 kg`,
  sources: [
    catalogue(c === 'M' ? 298 : 302),
    catalogue(c === 'M' ? 299 : 303),
    catalogue(334),
    {
      url: 'https://d2.blum.com/services/BEC003/cme108331_ep_dok_bau_%24spl-pl_%24aof_%24v1.pdf',
      note: 'Szuflada standardowa, s. 7 i 11. Od dołu prowadnicy do sufitu komory co najmniej 33 + 65,5 (M) lub 33 + 97,5 mm (K).',
    },
  ],
  profileHeight: c === 'M' ? 83.6 : 115.6,
  minRearClearance: 3,
  maxLoadKg: 30,
  metal: {
    heightClass: c,
    backHeight: c === 'M' ? 84 : 116,
    minSlot: c === 'M' ? 106 : 136.5,
    externalMinSlot: c === 'M' ? 98.5 : 130.5,
    boardId: 'kronospan-8685-sm-16',
    backBracket: `blum-z30-${c.toLowerCase()}`,
    frontBrackets: `blum-zif71-${c.toLowerCase()}`,
    frontProfile: 'blum-z31l1036a',
    handle: 'blum-zif80m5',
    runnerScrew: 'wkret-4x15-tandembox',
    assemblyFixings: 'blum-antaro-mocowania',
  },
  variants: mountings.map(([nl, screwOffsets]) => ({ nl, itemId: runnerId(nl), sides: sidesId(c, nl), screwOffsets })),
}));
