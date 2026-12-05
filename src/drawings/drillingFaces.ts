import type { Hole } from '@/core/engine/types';
import { PANEL_FACES, type PanelFace, type PanelSize } from '@/core/geometry/panelFrame';
import { approxEq } from '@/core/numeric/tolerance';
import { formatNumber } from '@/i18n/pl';

export interface DrillingHole extends Hole {
  /** Numer w całej formatce, wspólny dla karty i szablonu. */
  number: number;
  /** Wymiary od lewej i dolnej krawędzi aktualnie oglądanej ściany, w mm. */
  u: number;
  v: number;
  purposeName: string;
  tool: string;
}

export interface DrillingSeries {
  numbers: number[];
  axis: 'u' | 'v';
  pitch: number;
}

export interface DrillingFace {
  face: PanelFace;
  width: number;
  height: number;
  left: PanelFace;
  right: PanelFace;
  bottom: PanelFace;
  top: PanelFace;
  instruction: string;
  holes: DrillingHole[];
  rows32: DrillingSeries[];
}

/** Patrzymy z zewnątrz prostopadle na powierzchnię, U w prawo, V do góry. U × V daje normalną zewnętrzną. */
const FACE_FRAME = {
  A: {
    left: 'S1',
    right: 'S2',
    bottom: 'D1',
    top: 'D2',
    instruction: 'Lico A do góry. Krawędź D1 do siebie, S1 po lewej.',
  },
  B: {
    left: 'S2',
    right: 'S1',
    bottom: 'D1',
    top: 'D2',
    instruction: 'Odwróć płytę na lico B, zachowując D1 do siebie. S2 jest po lewej.',
  },
  D1: {
    left: 'S1',
    right: 'S2',
    bottom: 'B',
    top: 'A',
    instruction: 'Patrz od krawędzi D1. Lico A u góry, koniec S1 po lewej.',
  },
  D2: {
    left: 'S2',
    right: 'S1',
    bottom: 'B',
    top: 'A',
    instruction: 'Patrz od krawędzi D2. Lico A u góry, koniec S2 po lewej.',
  },
  S1: {
    left: 'D2',
    right: 'D1',
    bottom: 'B',
    top: 'A',
    instruction: 'Patrz od krawędzi S1. Lico A u góry, koniec D2 po lewej.',
  },
  S2: {
    left: 'D1',
    right: 'D2',
    bottom: 'B',
    top: 'A',
    instruction: 'Patrz od krawędzi S2. Lico A u góry, koniec D1 po lewej.',
  },
} as const;

function project(face: PanelFace, { l, w }: PanelSize, { x, y, z }: Hole) {
  switch (face) {
    case 'A':
      return { u: x, v: y };
    case 'B':
      return { u: l - x, v: y };
    case 'D1':
      return { u: x, v: z };
    case 'D2':
      return { u: l - x, v: z };
    case 'S1':
      return { u: w - y, v: z };
    case 'S2':
      return { u: y, v: z };
  }
}

const PURPOSE_NAMES: Readonly<Record<string, string>> = {
  camHousing: 'Puszka Minifix 15',
  camChannel: 'Kanał trzpienia Minifix',
  camBolt: 'Pilot trzpienia M200',
  woodDowel: 'Kołek ustalający',
  blumRunnerMark: 'Punkt pod wkręt prowadnicy Blum. Pilot zgodnie z wkrętem i płytą',
  undermountRunnerMark: 'Punkt pod wkręt prowadnicy ukrytej. Dobierz pilot do wkrętu i płyty',
  undermountRearPin: 'Gniazdo tylnego trzpienia prowadnicy Quadro',
  hingeCup: 'Puszka zawiasu Ø35. Lico A od strony wnętrza szafy',
  hingeCupMark: 'Punkt pod wkręt puszki. Dobierz pilot do wkrętu i płyty',
  hingePlate: 'Mocowanie prowadnika zawiasu',
  hingePull: 'Otwór przelotowy pod śrubę M4 uchwytu',
  blumBackMark: 'Punkt mocowania uchwytu drewnianego tyłu Blum',
  legMark: 'Punkt mocowania nóżki do wieńca dolnego',
  handleBore: 'Śruba M4 uchwytu meblowego',
  facadeFix: 'Wkręt łączący czoło skrzynki z frontem nakładanym',
  facadePilot: 'Punkt pod wkręt frontu nakładanego',
  blumInserta: 'Gniazdo mocowania frontu Blum INSERTA',
  blumExpando: 'Gniazdo EXPANDO stabilizacji frontu i dna Blum',
  confirmat: 'Konfirmat',
  shelfPin: 'Podpórka półki',
  moduleConnector: 'Śruba łącząca korpusy',
  nicheFixing: 'Przelot na wkręt maskownicy lub płyty wsporczej',
};

function describe(hole: Hole) {
  const purposeName = PURPOSE_NAMES[hole.purpose] ?? hole.purpose;
  const drill =
    hole.purpose === 'hingeCup'
      ? 'Wiertło puszkowe Ø35 mm z ogranicznikiem głębokości'
      : `${hole.purpose === 'camHousing' ? 'Wiertło puszkowe' : 'Wiertło'} Ø${formatNumber(hole.dia)} mm`;
  const tool = hole.cb ? `${drill}, pogłębiacz Ø${formatNumber(hole.cb.dia)} mm` : drill;
  return { purposeName, tool };
}

/** Grupujemy wyłącznie faktycznie wywiercane pozycje o identycznych parametrach; luka kończy rząd. */
function shelfPinSeries(holes: readonly DrillingHole[]): DrillingSeries[] {
  const rows: DrillingSeries[] = [];
  for (const axis of ['u', 'v'] as const) {
    const groups = Map.groupBy(
      holes.filter((hole) => hole.purpose === 'shelfPin'),
      (hole) =>
        JSON.stringify([hole[axis === 'u' ? 'v' : 'u'], hole.dia, hole.depth, hole.cb?.dia, hole.cb?.depth, hole.by]),
    );
    for (const group of groups.values()) {
      const sorted = group.sort((a, b) => a[axis] - b[axis]);
      let run: number[] = [];
      let previous = -Infinity;
      for (const hole of sorted) {
        if (!approxEq(hole[axis] - previous, 32)) {
          if (run.length >= 3) rows.push({ axis, pitch: 32, numbers: run });
          run = [];
        }
        run.push(hole.number);
        previous = hole[axis];
      }
      if (run.length >= 3) rows.push({ axis, pitch: 32, numbers: run });
    }
  }
  // W siatce 2D podajemy każdy numer raz. Pierwszeństwo ma dłuższy rząd.
  const seen = new Set<number>();
  return rows
    .sort((a, b) => b.numbers.length - a.numbers.length)
    .filter(({ numbers }) => {
      if (numbers.some((number) => seen.has(number))) return false;
      for (const number of numbers) seen.add(number);
      return true;
    });
}

/** Wszystkie otwory mają tę samą numerację niezależnie od kolejności ich dodania przez generator. */
export function drillingFaces(size: PanelSize, operations: readonly Hole[]): DrillingFace[] {
  let number = 0;
  const byFace = Map.groupBy(operations, (hole) => hole.face);
  return PANEL_FACES.map((face) => {
    const holes = (byFace.get(face) ?? []).map((hole) => ({
      ...hole,
      ...project(face, size, hole),
      ...describe(hole),
      number: 0,
    }));
    holes.sort((a, b) => a.v - b.v || a.u - b.u || compareOperation(a, b));
    for (const hole of holes) hole.number = ++number;
    const flat = face === 'A' || face === 'B';
    const alongWidth = face === 'S1' || face === 'S2';
    return {
      face,
      ...FACE_FRAME[face],
      width: alongWidth ? size.w : size.l,
      height: flat ? size.w : size.t,
      holes,
      rows32: shelfPinSeries(holes),
    };
  });
}

/** Klucz fizycznego wiercenia. Zawiera stronę wejścia, bazowe XYZ, pogłębienie oraz wykonawcę. */
export function operationKey(hole: Hole) {
  return [hole.face, hole.x, hole.y, hole.z, hole.dia, hole.depth, hole.cb?.dia, hole.cb?.depth, hole.by, hole.purpose];
}

function compareOperation(a: Hole, b: Hole) {
  const left = JSON.stringify(operationKey(a));
  const right = JSON.stringify(operationKey(b));
  return left < right ? -1 : left > right ? 1 : 0;
}
