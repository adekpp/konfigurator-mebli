const gtv = (file: string, note: string) => [
  {
    url: `https://assets.gtv.com.pl/assets/attachments/karta_produktowa/${file}`,
    note,
  },
];
const leg = {
  kind: 'furnitureLeg',
  unit: 'szt',
  maker: 'GTV',
  verified: true,
  minHeight: 100,
  remarks: 'Przed obciążeniem potwierdź dopuszczalne obciążenie nóżki i mocowania w wybranej płycie.',
};
const rayVariants = [
  ['gtv-ray-192', 'UZ-RAY-192-20M', 192, 232, 'czarny mat'],
  ['gtv-ray-320', 'UZ-RAY-320-20M', 320, 360, 'czarny mat'],
  ['gtv-ray-128-graphite', 'UZ-RAY-128-25', 128, 168, 'jasny grafit'],
] as const;
export const furnitureHardware = [
  {
    id: 'undermount-screw-4x16',
    name: 'Wkręt do montażu prowadnic ukrytych, Ø4 × 16 mm',
    kind: 'fastener',
    fastener: 'screw',
    maker: 'Dowolny producent',
    unit: 'szt',
    verified: true,
    d: 4,
    l: 16,
    remarks: 'Dobierz łeb do otworów zakupionej prowadnicy. Przy Dynapro karta wskazuje łeb Ø7 mm.',
    sources: [
      {
        url: 'https://webdata.drevotrust.cz/montazni_navody/hettich/Quadro%20V6/Montazni-navod_QV6_SFD_SiSy_EB23.pdf',
        note: 'Hettich Quadro V6, śruby montażowe Ø4 × 16 mm.',
      },
      {
        url: 'https://www.grass.eu/fileadmin/user_upload/grass.eu/Downloads/Dynapro/BRO_Dynapro_10-2023_EN_screen.pdf#page=13',
        note: 'GRASS Dynapro EB 21, montaż wkrętem Ø4 × 16 mm, łeb Ø7.',
      },
    ],
  },
  ...rayVariants.map(([id, manufacturerCode, spacing, length, finish]) => ({
    id,
    manufacturerCode,
    name: `Uchwyt GTV RAY ${spacing} mm, ${finish}`,
    maker: 'GTV',
    kind: 'frontPull',
    unit: 'kpl',
    spacing,
    length,
    width: 14,
    projection: 25.5,
    screwLength: 22,
    threadDepth: 6.5,
    verified: true,
    sources: [
      { url: `https://gtv.com.pl/produkt/${manufacturerCode}/`, note: 'Wariant produktu i śruby M4 × 22 w komplecie.' },
      ...gtv(
        'UZ-RAY_GZ-RAY__KP__PL-EN-UA-HU_2025.pdf#page=2',
        'Rysunek uchwytów i tabela wariantów. Głębokość gwintu M4 to 6,5 mm.',
      ),
    ],
  })),
  {
    ...leg,
    id: 'gtv-bd867-100',
    manufacturerCode: 'NM-BD867-100',
    name: 'Nóżka okrągła BD-867 100 mm, aluminium',
    section: 'round',
    maxHeight: 100,
    shaftSize: 50,
    plateSize: 56,
    holePitch: 31,
    holeDia: 5,
    sources: gtv(
      'Karta_produktowa_PL-EN-RU__2021_351.pdf',
      'GTV s. 349, dolny rysunek BD-867. Rozstaw osi w rzucie płyty.',
    ),
  },
  {
    ...leg,
    id: 'gtv-sqa100-01',
    manufacturerCode: 'NM-SQA100-01',
    name: 'Nóżka kwadratowa SQA 100–110 mm, chrom',
    section: 'square',
    maxHeight: 110,
    shaftSize: 30,
    plateSize: 60.5,
    holePitch: 42,
    holeDia: 4.1,
    sources: gtv('Karta_produktowa_PL-EN-RU__2021_355.pdf', 'GTV s. 353, górny rysunek SQA, wariant 100 + 10.'),
  },
  {
    id: 'blum-zsf39a2',
    kind: 'drawerComponent',
    unit: 'szt',
    maker: 'Blum',
    verified: true,
    manufacturerCode: 'ZSF.39A2',
    name: 'Mocowanie frontu zewnętrznego TANDEMBOX INSERTA',
    sources: [
      {
        url: 'https://d2.blum.com/services/BEC003/cme108331_ep_dok_bau_%24spl-pl_%24aof_%24v1.pdf',
        note: 'TANDEMBOX antaro, s. 7 i 11, po dwa mocowania na szufladę.',
      },
    ],
  },
  {
    id: 'blum-z9610e1',
    kind: 'drawerComponent',
    unit: 'szt',
    maker: 'Blum',
    verified: true,
    manufacturerCode: 'Z96.10E1',
    name: 'Stabilizacja frontu i dna TANDEMBOX EXPANDO',
    sources: [
      {
        url: 'https://d2.blum.com/services/BEC003/cme108331_ep_dok_bau_%24spl-pl_%24aof_%24v1.pdf',
        note: 'S. 45, liczba zależna od szerokości korpusu i wysokości frontu. Gniazda w froncie w rozstawie 32 mm.',
      },
    ],
  },
  ...[16, 25, 30].map((l) => ({
    id: `klimas-kmh-4x${l}`,
    name: `Wkręt do płyty Ø4 × ${l} mm, łeb stożkowy PZ`,
    kind: 'fastener',
    maker: 'Klimas Wkręt-met',
    verified: true,
    unit: 'szt',
    fastener: 'screw',
    d: 4,
    l,
    manufacturerCode: `KMH-400${l}`,
    sources: [
      {
        url: 'https://www.wkret-met.com/wkrety-i-laczniki-do-stolarki-otworowej/kdh-kmh-bwk/',
        note: 'Tabela wkrętów hartowanych do drewna i płyt. Dobór miejsca, długości i wkrętów do mocowania jest decyzją projektu.',
      },
    ],
  })),
];
