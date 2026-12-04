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
const blum = { maker: 'Blum', verified: true, sources: blumSource };
const gtv = { maker: 'GTV', verified: true, sources: gtvSource };
const styles = [
  ['full', 'nakładany', '71B3550', 'ZM-ECHC09BEO'],
  ['half', 'bliźniaczy', '71B3650', 'ZM-ECHC08BEO'],
  ['inset', 'wpuszczany', '71B3750', 'ZM-ECHC07BEO'],
] as const;
export const hingeHardware: HardwareItem[] = [
  ...styles.flatMap(([style, name, blumCode, gtvCode]): HardwareItem[] => [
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
