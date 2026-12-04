import type { Board, Catalog } from '@/core/catalog/types';
import type { Hole } from '@/core/engine/types';
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import { describeGroove } from '../grooves';
import type { CutListRow } from '../types';

export type CutListCell = string | number | null;

export interface CutListExportInput {
  readonly rows: readonly CutListRow[];
  readonly catalog: Catalog;
  readonly profile: CuttingServiceProfile;
  readonly projectName: string;
  /** Data eksportu w formacie ISO 8601, przekazana przez aplikację. */
  readonly exportedAt: string;
}

export interface CutListTable {
  readonly name: string;
  readonly header: readonly string[];
  readonly rows: readonly (readonly CutListCell[])[];
  readonly footer: readonly (readonly CutListCell[])[];
}

const HEADERS = [
  'Lp',
  'Etykieta',
  'Nazwa',
  'Moduł',
  'Materiał',
  'Gr',
  'Dł. gotowa',
  'Szer. gotowa',
  'Ilość',
  'Słoje (1/0)',
  'D1',
  'D2',
  'S1',
  'S2',
  'Legenda obrzeży',
  'Dł. cięcia',
  'Szer. cięcia',
  'Obróbki',
  'Uwagi',
] as const;

const EDGE_KEYS = ['D1', 'D2', 'S1', 'S2'] as const;

/** Cyfry bez grupowania, z przecinkiem dziesiętnym używanym w polskim Excelu. */
export function decimalForCutList(value: number): string {
  return String(Number(value.toFixed(8))).replace('.', ',');
}

export function cutListIntroduction({ projectName, exportedAt, profile, rows }: CutListExportInput): CutListCell[][] {
  return [
    ['Lista formatek', projectName],
    ['Data eksportu', exportedAt],
    ['Profil hurtowni', profile.name],
    ['Jednostka', 'mm'],
    [
      rows.some((r) => r.partKeys.some((key) => key.includes('/hinged:')))
        ? 'Wymiar gotowy zawiera obrzeża. Długość jest wzdłuż słojów. Na frontach uchylnych D1 wyznacza stronę zawiasów, a lico A stronę wnętrza szafy.'
        : 'Wymiar gotowy zawiera obrzeża. Długość jest wzdłuż słojów. D1 to krawędź przednia.',
    ],
    ['Wymiar do cięcia = wymiar gotowy pomniejszony o grubość obrzeży po przeciwnych stronach.'],
    ['Tolerancja wymiaru (± mm)', profile.tolerance],
  ];
}

function describeOperation(hole: Hole): string {
  const { face, x, y, z, dia, depth, cb, purpose } = hole;
  const at = `X ${decimalForCutList(x)}, Y ${decimalForCutList(y)}, Z ${decimalForCutList(z)}`;
  const drill = `Ø${decimalForCutList(dia)}, ${depth === 'through' ? 'na wylot' : `gł. ${decimalForCutList(depth)}`}`;
  const counterbore = cb
    ? `, pogłębienie Ø${decimalForCutList(cb.dia)}${cb.depth === undefined ? '' : ` × ${decimalForCutList(cb.depth)}`}`
    : '';
  const operation =
    purpose === 'hingeCup' ? `puszka zawiasu, B ${decimalForCutList(y - dia / 2)} mm od gotowej krawędzi D1` : purpose;
  return `${face}: ${at}, ${drill}${counterbore} (${operation})`;
}

function usableSheetArea(profile: CuttingServiceProfile, board: Board | undefined): number {
  const l = Math.min(profile.sheet.l, board?.sheet.l ?? profile.sheet.l) - 2 * profile.trim;
  const w = Math.min(profile.sheet.w, board?.sheet.w ?? profile.sheet.w) - 2 * profile.trim;
  return Math.max(0, l) * Math.max(0, w);
}

function createTable(rows: readonly CutListRow[], first: CutListRow, input: CutListExportInput): CutListTable {
  const { catalog, profile } = input;
  const board = catalog.board(first.boardId);
  const materialName = board?.name ?? first.boardId;
  const bandTotals = new Map<string, number>();
  let finishedArea = 0;
  let cutArea = 0;
  const data = rows.map((row): CutListCell[] => {
    finishedArea += row.l * row.w * row.qty;
    cutArea += row.cutL * row.cutW * row.qty;
    const bands = new Set<string>();
    for (const key of EDGE_KEYS) {
      const code = row[key];
      if (code === null) continue;
      bands.add(code);
      const length = key === 'D1' || key === 'D2' ? row.l : row.w;
      bandTotals.set(code, (bandTotals.get(code) ?? 0) + (length + profile.bandAllowance) * row.qty);
    }
    const legend = [...bands].map((code) => `${code} = ${catalog.edgeBand(code)?.name ?? code}`).join(' | ');
    return [
      row.lp,
      row.labels.join(', '),
      row.name,
      row.unit,
      materialName,
      row.tNom,
      row.l,
      row.w,
      row.qty,
      row.grain ? 1 : 0,
      row.D1,
      row.D2,
      row.S1,
      row.S2,
      legend,
      row.cutL,
      row.cutW,
      [
        ...row.serviceOps.filter(({ by }) => by === 'service').map(describeOperation),
        ...(row.serviceGrooves ?? []).map((g) => describeGroove(g, row.l)),
      ].join(' | '),
      row.notes,
    ];
  });
  const area = usableSheetArea(profile, board);
  return {
    name: `${materialName} – ${decimalForCutList(first.tNom)} mm`,
    header: HEADERS,
    rows: data,
    footer: [
      ['Powierzchnia gotowa (m²)', Number((finishedArea / 1e6).toFixed(8))],
      ...[...bandTotals].map(([code, length]) => [
        'Obrzeże (mb, z naddatkiem)',
        code,
        Number((length / 1000).toFixed(8)),
      ]),
      ['Szacunek liczby arkuszy z powierzchni (bez rozkroju)', area > 0 ? Math.ceil(cutArea / area) : null],
    ],
  };
}

/** Ta sama kolejność i kolumny w obu formatach, z osobną sekcją na materiał i grubość nominalną. */
export function cutListTables(input: CutListExportInput): CutListTable[] {
  const groups = new Map<string, CutListRow[]>();
  for (const row of input.rows) {
    const key = JSON.stringify([row.boardId, row.tNom]);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  const tables: CutListTable[] = [];
  for (const rows of groups.values()) {
    const [first] = rows;
    if (first) tables.push(createTable(rows, first, input));
  }
  return tables;
}
