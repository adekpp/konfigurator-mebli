import type { DrillingFace, DrillingHole } from './drilling';

/** Pole robocze w mm; pozostałą część A4 zajmują instrukcje i wzorce skali. */
const FIELD_WIDTH = 180;
const FIELD_HEIGHT = 178;
const OVERLAP = 10;

export interface TemplateTile {
  col: number;
  row: number;
  /** Lewy dolny narożnik w bazie oglądanej ściany. */
  u: number;
  v: number;
  width: number;
  height: number;
  holes: DrillingHole[];
  /** Krzyżyki zapisane w bazie ściany, wspólne dla obu sąsiednich wydruków. */
  marks: { u: number; v: number }[];
}

function axisTiles(center: number, radius: number, extent: number, field: number): number[] {
  const step = field - OVERLAP;
  const last = Math.max(0, Math.ceil((extent - field) / step));
  const owner = Math.max(0, Math.min(last, Math.floor((center - OVERLAP / 2) / step)));
  const result = [owner];
  // Mały otwór mieszczący się w zakładce potrzebuje jednego arkusza. Duży musi zachować cały obrys.
  for (let i = owner; i > 0 && center - radius < i * step; i--) result.push(i - 1);
  for (let i = owner; i < last && center + radius > i * step + field; i++) result.push(i + 1);
  return result;
}

/** Wyłącznie pola z obróbką DIY; puste pasy między strefami wymiarujemy od rzeczywistej krawędzi. */
export function templateTiles(face: DrillingFace): TemplateTile[] {
  const holes = face.holes.filter((hole) => hole.by === 'diy');
  const tiles = new Map<string, TemplateTile>();
  const key = (col: number, row: number) => `${col},${row}`;
  for (const hole of holes) {
    const radius = hole.dia / 2;
    for (const col of axisTiles(hole.u, radius, face.width, FIELD_WIDTH)) {
      for (const row of axisTiles(hole.v, radius, face.height, FIELD_HEIGHT)) {
        const id = key(col, row);
        if (tiles.has(id)) continue;
        const u = col * (FIELD_WIDTH - OVERLAP);
        const v = row * (FIELD_HEIGHT - OVERLAP);
        tiles.set(id, {
          col,
          row,
          u,
          v,
          width: Math.min(FIELD_WIDTH, face.width - u),
          height: Math.min(FIELD_HEIGHT, face.height - v),
          holes: [],
          marks: [],
        });
      }
    }
  }
  for (const tile of tiles.values()) {
    tile.holes = holes.filter(
      ({ u, v, dia }) =>
        u + dia / 2 >= tile.u &&
        u - dia / 2 <= tile.u + tile.width &&
        v + dia / 2 >= tile.v &&
        v - dia / 2 <= tile.v + tile.height,
    );
    const right = tiles.get(key(tile.col + 1, tile.row));
    const above = tiles.get(key(tile.col, tile.row + 1));
    for (const fraction of [0.25, 0.75]) {
      if (right) {
        const mark = { u: right.u + OVERLAP / 2, v: tile.v + tile.height * fraction };
        tile.marks.push(mark);
        right.marks.push(mark);
      }
      if (above) {
        const mark = { u: tile.u + tile.width * fraction, v: above.v + OVERLAP / 2 };
        tile.marks.push(mark);
        above.marks.push(mark);
      }
    }
  }
  return [...tiles.values()].sort((a, b) => a.row - b.row || a.col - b.col);
}
