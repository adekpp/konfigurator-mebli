import type { DrawerSystemData, HardwareItem } from '@/core/catalog/types';

const catalogue =
  'https://www.grass.eu/fileadmin/user_upload/grass.eu/Downloads/Dynapro/BRO_Dynapro_10-2023_EN_screen.pdf';
const order = {
  url: `${catalogue}#page=12`,
  note: 'Dynapro Soft-close EB 21, s. 12. Para prowadnic 500 mm 40 kg i zestaw zapadek z adapterami 2D.',
};
const planning = {
  url: `${catalogue}#page=13`,
  note: 'S. 13. SKL, MET, światło skrzynki, obróbka i położenie otworów prowadnic oraz osprzętu 2D.',
};
const installation = {
  url: `${catalogue}#page=32`,
  note: 'S. 32. Osadzanie i odpinanie skrzynki oraz sprawdzenie grubości podłoża pod wkręty szyn.',
};
const locksScrews = {
  url: 'https://eshop.wuerth.de/2D-snap-on-coupling-and-adapter-Dynapro-slide-SNAPONCUPL-FGUID-2D-DYNAP/F134117193.sku/en/US/EUR/',
  note: 'Dla sprzęgieł i adapterów F134117193 wskazane są wkręty do płyty Ø3,5 mm. Długość dobrać do płyty i osprzętu.',
};

const runnerId = 'grass-dynapro-40-500';
const locksId = 'grass-dynapro-2d';
const fixingsId = 'grass-dynapro-2d-wkrety';

export const grassDynaproHardware: HardwareItem[] = [
  {
    id: runnerId,
    name: 'Prowadnice GRASS Dynapro EB 21 Soft-close 40 kg, 500 mm, para L/P',
    kind: 'drawerRunnerPair',
    unit: 'kpl',
    maker: 'GRASS',
    manufacturerCode: 'F130107820',
    verified: true,
    sources: [order, planning, installation],
  },
  {
    id: locksId,
    name: 'GRASS Dynapro 2D, dwa sprzęgła przednie i dwa adaptery tylne',
    kind: 'drawerComponent',
    unit: 'kpl',
    maker: 'GRASS',
    manufacturerCode: 'F134117193',
    verified: true,
    sources: [order, planning, locksScrews],
  },
  {
    id: fixingsId,
    name: 'Wkręty do sprzęgieł i adapterów Dynapro 2D, Ø3,5 mm, 10 szt.',
    kind: 'drawerMountingFixings',
    unit: 'kpl',
    maker: 'Dowolny producent',
    verified: true,
    remarks: 'Przyłóż zakupione elementy. Dobierz długość wkrętów do grubości płyty i kształt łba do gniazda osprzętu.',
    sources: [locksScrews, planning],
  },
];

export const grassDynaproSystem: DrawerSystemData = {
  id: 'grass-dynapro-40',
  name: 'GRASS Dynapro EB 21 · Soft-close 40 kg',
  maker: 'GRASS',
  verified: true,
  sources: [order, planning, installation],
  // Obrys do podglądu oparty na prześwicie montażowym, s. 13.
  profileHeight: 38,
  minRearClearance: 3,
  maxLoadKg: 40,
  undermount: {
    boardId: 'kronospan-8685-sm-16',
    insideWidthDeduction: 42,
    widthTolerance: 1.5,
    minInsideWidth: 138,
    maxSideThickness: 16,
    boxDepthDeduction: 10,
    insetDepthExtra: 18,
    bottomRecess: 10,
    minHeightAboveBottom: 53,
    topClearance: 7,
    screwLineAboveBottom: 10,
    minScrewLineAboveFloor: 38,
    runnerWidth: 21,
    railScrew: 'undermount-screw-4x16',
    locks: locksId,
    lockFixings: fixingsId,
    catchInstruction:
      'Przyłóż lewe i prawe sprzęgło 2D od spodu dna, przy czole skrzynki, w położeniu z rysunku GRASS na s. 13. Każde przykręć dwoma wkrętami do płyty Ø3,5 mm dobranymi do gniazd i grubości dna.',
    rearInstruction:
      'Po zewnętrznej stronie tyłu przyłóż lewy i prawy adapter 2D zgodnie z prawym rysunkiem na s. 13 katalogu GRASS. Przenieś trzy punkty z każdego adaptera i przykręć wkrętami do płyty Ø3,5 mm. Zachowaj co najmniej 12 mm miejsca za skrzynką.',
  },
  // S. 13, wiersz 480–520: 37 mm od KV oraz odsunięcia 0, 32, 256 i 288 mm.
  variants: [{ nl: 500, itemId: runnerId, screwOffsets: [37, 69, 293, 325] }],
};
