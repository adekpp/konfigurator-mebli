import type { DrawerSystemData, HardwareItem } from '@/core/catalog/types';

const assembly = {
  url: 'https://webdata.drevotrust.cz/montazni_navody/hettich/Quadro%20V6/Montazni-navod_QV6_SFD_SiSy_EB23.pdf',
  note: 'Instrukcja producenta MTA 9 296 802 00, s. 1–2. Rysunki dla montażu nasuwanego EB 23, tabela nawierceń, tylny zaczep i zatrzaski.',
};
const references = {
  short:
    'https://shop.hettich.com/pl_PL/Systemy-prowadnic/Ukryte-prowadnice/Prowadnice-Quadro/Quadro-V6/Quadro-V6-z-Silent-System%2C-400-mm%2C-lewe-i-prawe/p/9269755',
  long: 'https://shop.hettich.com/pl_PL/Systemy-prowadnic/Ukryte-prowadnice/Prowadnice-Quadro/Quadro-V6/Quadro-V6-z-Silent-System%2C-500-mm%2C-lewe-i-prawe/p/9269757',
  catches:
    'https://shop.hettich.com/pl_PL/Systemy-prowadnic/Ukryte-prowadnice/Prowadnice-Quadro/Akcesoria/Zatrzaski/Zatrzaski%2C-lewe-i-prawe/p/9144597',
};
const sizes = [
  { nl: 400, code: '9269755', url: references.short, offsets: [37, 69, 261] },
  { nl: 500, code: '9269757', url: references.long, offsets: [37, 69, 261, 325] },
];

const runnerId = (length: number) => `hettich-quadro-v6-${length}`;

export const hettichQuadroHardware: HardwareItem[] = [
  ...sizes.map(
    ({ nl, code, url }): HardwareItem => ({
      id: runnerId(nl),
      name: `Prowadnice Hettich Quadro V6 Silent System 30 kg, EB 23, L/P, ${nl} mm`,
      manufacturerCode: code,
      maker: 'Hettich',
      kind: 'drawerRunnerPair',
      unit: 'kpl',
      verified: true,
      sources: [{ url, note: 'Para prowadnic z pełnym wysuwem do skrzynek drewnianych, montaż nasuwany.' }, assembly],
    }),
  ),
  {
    id: 'hettich-quadro-catches',
    name: 'Zatrzaski do szuflady drewnianej Hettich Quadro V6, para z regulacją wysokości',
    manufacturerCode: '9144597',
    maker: 'Hettich',
    kind: 'drawerComponent',
    unit: 'kpl',
    verified: true,
    sources: [{ url: references.catches, note: 'Wariant lewy i prawy do Quadro V6 i Quadro 25.' }],
  },
  {
    id: 'hettich-quadro-screw-3-5x20',
    name: 'Wkręty do zatrzasków Quadro V6, 4 × Ø3,5 × 20 mm, łeb stożkowy',
    maker: 'Według specyfikacji Hettich',
    kind: 'drawerMountingFixings',
    unit: 'kpl',
    verified: true,
    sources: [assembly],
  },
];

export const hettichQuadroSystem: DrawerSystemData = {
  id: 'hettich-quadro-v6',
  name: 'Hettich Quadro V6 Silent System 30 kg',
  maker: 'Hettich',
  verified: true,
  sources: [
    { url: references.long, note: 'Wariant 500 mm, obciążenie 30 kg, głębokość zabudowy 513 mm, lewa i prawa.' },
    { url: references.short, note: 'Wariant 400 mm, obciążenie 30 kg, głębokość zabudowy 413 mm, lewa i prawa.' },
    assembly,
  ],
  remarks:
    'Projekt przyjmuje dno z płyty 16 mm i prześwit pod dnem 12,5 mm. Wymaga światła skrzynki 160 mm na obie strefy zatrzasków oraz 48 mm wysokości ponad spodem dna. Wysokość chwytu 35 mm i dodatkowe 3 mm pod prowadnicą stanowią zapas montażowy projektu.',
  profileHeight: 37,
  minRearClearance: 13,
  maxLoadKg: 30,
  undermount: {
    boardId: 'kronospan-8685-sm-16',
    insideWidthDeduction: 46,
    widthTolerance: 0,
    minInsideWidth: 160,
    maxSideThickness: 19,
    boxDepthDeduction: 0,
    insetDepthExtra: 0,
    bottomRecess: 12.5,
    minHeightAboveBottom: 48,
    topClearance: 35,
    screwLineAboveBottom: 9.5,
    minScrewLineAboveFloor: 40,
    // Pasy na podglądzie pokazują prowadnice do linii EB 23 przy wnętrzu skrzynki.
    runnerWidth: 23,
    railScrew: 'undermount-screw-4x16',
    locks: 'hettich-quadro-catches',
    lockFixings: 'hettich-quadro-screw-3-5x20',
    catchInstruction:
      'Przyłóż oba zatrzaski od spodu przy czole skrzynki. Przenieś osie i kąty z zakupionych zatrzasków według rysunku Hettich. Użyj dwóch wkrętów Ø3,5 × 20 mm na stronę. Sprawdź wcześniej głębokość ich wejścia w płytę i ustaw ogranicznik. Po wsunięciu sprawdź zablokowanie obu stron.',
    rearInstruction: 'Pozostaw prześwit pod tyłem na prowadnice. Nasuń tył na oba trzpienie w gniazdach Ø6 × 10 mm.',
    rearPin: { diameter: 6, depth: 10, inset: 7, aboveBottom: 11 },
  },
  variants: sizes.map(({ nl, offsets }) => ({ nl, itemId: runnerId(nl), screwOffsets: offsets })),
};
