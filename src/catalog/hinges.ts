import type { HardwareItem, HingeSystem } from '@/core/catalog/types';

const blumSource = [76, 77, 153].map((page) => ({
  url: `https://publications.blum.com/2024/catalogue/pl/${page}/`,
  note: `Katalog Blum 2024/25, s. ${page}.`,
}));
const gtvSource = [
  {
    url: 'https://assets.gtv.com.pl/assets/attachments/karta_techniczna/Karta_techniczna_2020_12-13.pdf',
    note: 'ECHC, s. 10–11. Kody, skład zestawu, tabela nałożenia, wiercenia i obrys przy otwarciu.',
  },
];
const hettichProduct = (code: string) => `https://shop.hettich.com/pl_PL/p/${code}`;
const sensysBrochure =
  'https://www.hettich.com/fileadmin/Media_Center/Catalogue/Sensys_Brochure_1121__918941701_US_Pattern.pdf';
const sensysSource = [
  {
    url: `${sensysBrochure}#page=16`,
    note: 'S. 26. Sensys 110°, wzory nałożenia, minimalne szczeliny, wystawanie i głębokość ramienia.',
  },
  {
    url: `${sensysBrochure}#page=66`,
    note: 'S. 76–77. Orientacyjny dobór liczby zawiasów, rozstaw i montaż frontu wpuszczanego.',
  },
];
const sensysPlate = {
  url: hettichProduct('9071575'),
  note: 'Prowadnik 0 mm, nawiercenia 37 × 32 mm, wkręty z łbem wpuszczanym Ø4,5 × 16 mm.',
};
const blum = { maker: 'Blum', verified: true, sources: blumSource };
const gtv = { maker: 'GTV', verified: true, sources: gtvSource };
const hettich = { maker: 'Hettich', verified: true };
const styles = [
  ['full', 'nakładany', '71B3550', 'ZM-ECHC09BEO', '9071205'],
  ['half', 'bliźniaczy', '71B3650', 'ZM-ECHC08BEO', '9071206'],
  ['inset', 'wpuszczany', '71B3750', 'ZM-ECHC07BEO', '9071207'],
] as const;
export const hingeHardware: HardwareItem[] = [
  ...styles.flatMap(([style, name, blumCode, gtvCode, hettichCode]): HardwareItem[] => [
    {
      ...blum,
      id: `blum-110-${style}`,
      kind: 'hinge',
      unit: 'szt',
      name: `Zawias Blum CLIP top BLUMOTION 110° ${name}, na wkręty`,
      manufacturerCode: blumCode,
    },
    {
      ...gtv,
      id: `gtv-echc-${style}`,
      kind: 'hinge',
      unit: 'kpl',
      name: `Zawias GTV ECHC ${name} z prowadnikiem H0, zaślepkami i czterema wkrętami`,
      manufacturerCode: gtvCode,
    },
    {
      ...hettich,
      id: `hettich-sensys-${style}`,
      kind: 'hinge',
      unit: 'szt',
      name: `Zawias Hettich Sensys 8645i 110° ${name}, TH 52, na wkręty`,
      manufacturerCode: hettichCode,
      sources: [{ url: hettichProduct(hettichCode), note: 'Karta artykułu Hettich i pliki CAD.' }],
    },
  ]),
  {
    ...blum,
    id: 'blum-173l6100',
    kind: 'hingePlate',
    unit: 'szt',
    name: 'Prowadnik krzyżakowy Blum 0 mm, 37/32',
    manufacturerCode: '173L6100',
  },
  ...[15, 17].map(
    (l): HardwareItem => ({
      ...blum,
      kind: 'fastener',
      fastener: 'screw',
      id: `blum-609-${l}`,
      name: `Wkręt Blum do płyty 3,5 × ${l} mm`,
      manufacturerCode: `609.${l}00`,
      d: 3.5,
      l,
      unit: 'szt',
    }),
  ),
  {
    ...hettich,
    id: 'hettich-9071575',
    kind: 'hingePlate',
    unit: 'szt',
    name: 'Prowadnik krzyżakowy Hettich Sensys 0 mm, 37/32',
    manufacturerCode: '9071575',
    sources: [sensysPlate],
  },
  {
    ...hettich,
    id: 'hettich-71925',
    kind: 'fastener',
    fastener: 'screw',
    unit: 'szt',
    d: 3.5,
    l: 16,
    name: 'Wkręt Hettich do przykręcanej puszki 3,5 × 16 mm',
    manufacturerCode: '71925',
    sources: [{ url: hettichProduct('71925'), note: 'Wkręt do montażu zawiasów w materiałach drewnopochodnych.' }],
  },
  {
    id: 'screw-sensys-plate-4.5x16',
    maker: 'według specyfikacji Hettich',
    kind: 'fastener',
    fastener: 'screw',
    unit: 'szt',
    d: 4.5,
    l: 16,
    name: 'Wkręt z łbem wpuszczanym 4,5 × 16 mm do prowadnika Sensys',
    verified: true,
    sources: [sensysPlate],
  },
  {
    id: 'gtv-ray-128',
    maker: 'GTV',
    name: 'Uchwyt GTV RAY 128 mm, czarny, z dwiema śrubami M4 × 22',
    kind: 'frontPull',
    unit: 'kpl',
    spacing: 128,
    length: 168,
    width: 14,
    projection: 25.5,
    screwLength: 22,
    threadDepth: 6.5,
    manufacturerCode: 'UZ-RAY-128-20M',
    verified: true,
    sources: [
      {
        url: 'https://assets.gtv.com.pl/assets/attachments/karta_produktowa/UZ-RAY_GZ-RAY__KP__PL-EN-UA-HU_2025.pdf',
        note: 'Wariant 128, rysunek ze s. 2. Większy obrys poprzeczny 14 mm.',
      },
      {
        url: 'https://gtv.com.pl/produkt/UZ-RAY-128-20M/',
        note: 'Opakowanie z dwiema śrubami M4 × 22. Strona podaje szerokość 13 mm.',
      },
    ],
  },
];
const bands = (heights: readonly number[], masses: readonly number[]) =>
  heights.map((height, i) => ({ height, kg: masses[i] ?? 0, count: i + 2 }));
export const hingeSystems: HingeSystem[] = [
  {
    ...blum,
    id: 'blum-clip-top-110',
    name: 'Blum CLIP top BLUMOTION 110°',
    sources: [
      ...blumSource,
      { url: 'https://ea.blum.com/en/number-of-hinges/' },
      { url: 'https://publications.blum.com/2024/catalogue/pl/718/' },
    ],
    variants: {
      full: { itemId: 'blum-110-full', offset: 11, doorProjection: 12, armProjection: 21.5 },
      half: { itemId: 'blum-110-half', offset: 1.5, doorProjection: 21.5, armProjection: 31 },
      inset: { itemId: 'blum-110-inset', offset: -7, doorProjection: 30, armProjection: 39.5 },
    },
    angle: 110,
    minB: 3,
    maxB: 7,
    cupDepth: 13,
    minT: 16,
    maxT: 18,
    plateInset: 1.5,
    sideAdjustment: 2,
    extraHingeWidth: 650,
    plateId: 'blum-173l6100',
    cupScrewId: 'blum-609-15',
    plateScrewId: 'blum-609-17',
    platePilotDepth: 2,
    flangeWidth: 57,
    armLength: 68,
    bands: bands([750, 1500, 2100, 2500], [6, 12, 17, 22]),
  },
  {
    ...hettich,
    id: 'hettich-sensys-110',
    name: 'Hettich Sensys 8645i 110° · TH 52',
    sources: [
      ...sensysSource,
      sensysPlate,
      ...styles.map(([, , , , code]) => ({
        url: hettichProduct(code),
        note: 'Wersja TH na wkręty, korpus puszki 12,8 mm. Na rysunku otwór Ø35 × 12,9 mm.',
      })),
    ],
    variants: {
      full: { itemId: 'hettich-sensys-full', offset: 12.5, doorProjection: 8.5, armProjection: 25 },
      half: { itemId: 'hettich-sensys-half', offset: 3, doorProjection: 18, armProjection: 31 },
      inset: { itemId: 'hettich-sensys-inset', offset: -4, doorProjection: 25, armProjection: 38 },
    },
    angle: 110,
    minB: 3,
    maxB: 7,
    cupDepth: 12.9,
    cupFixing: { spacing: 52, offset: 5.5 },
    // Grubość sprawdzona dla przyjętych szczelin i wkrętu do puszki o długości 16 mm.
    minT: 16,
    maxT: 19,
    plateInset: 1,
    sideAdjustment: 2,
    minHingeSpread: 280,
    plateId: 'hettich-9071575',
    cupScrewId: 'hettich-71925',
    plateScrewId: 'screw-sensys-plate-4.5x16',
    // Karta pokazuje oś ręcznego nawiercenia, a głębokość dobiera się do wkrętu i grubości boku.
    platePilotDepth: 2,
    // Konserwatywny obrys do omijania półek, z szerokości w danych podstawowych artykułu.
    flangeWidth: 67.5,
    armLength: 72,
    bands: bands([1000, 1700, 2200, 2400, 2600, 2800], [7.7, 13.7, 17.1, 22, 22, 22]),
  },
  {
    ...gtv,
    id: 'gtv-echc-prestige',
    name: 'GTV PRESTIGE ECHC · otwarcie 102° według rysunku',
    sources: [
      ...gtvSource,
      {
        url: 'https://gtv.com.pl/wp-content/uploads/2024/04/Katalog-produktow-2023-akcesoria-meblowe.pdf#page=70',
        note: 'Orientacyjna liczba standardowych zawiasów Ø35 dla frontów do 600 mm.',
      },
    ],
    variants: {
      full: { itemId: 'gtv-echc-full', offset: 13, doorProjection: 8, armProjection: 24 },
      half: { itemId: 'gtv-echc-half', offset: 3, doorProjection: 16, armProjection: 27 },
      inset: { itemId: 'gtv-echc-inset', offset: -5, doorProjection: 26, armProjection: 37 },
    },
    angle: 102,
    minB: 3,
    maxB: 5,
    cupDepth: 12,
    minT: 16,
    maxT: 18,
    plateInset: 2,
    sideAdjustment: 2,
    platePilotDepth: 12,
    flangeWidth: 63,
    armLength: 70,
    bands: bands([750, 1500, 2100, 2500], [6, 12, 17, 20]),
  },
];
