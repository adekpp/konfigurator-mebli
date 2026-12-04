import { fasteningSymbol } from '@/catalog/fasteningSymbols';
import type { PanelFace } from '@/core/geometry/panelFrame';
import type { DrillingCard, DrillingFace, DrillingHole } from '@/drawings/drilling';

const INK = '#162d32';
const MUTED = '#586970';
const ACCENT = '#28695e';
const PAPER = '#f1f5f2';

interface Point {
  x: number;
  y: number;
}
interface Box extends Point {
  w: number;
  h: number;
}

function line(a: Point, b: Point, stroke = INK, weight = 0.7): string {
  return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}" stroke-width="${weight}"/>`;
}

/** Podpisy w rysunku są symbolami ścian lub numerami z modelu. Nazwy użytkownika składa pdfmake. */
function text(value: string, x: number, y: number, strong = false) {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="Roboto" font-size="${strong ? 8.5 : 8}"${strong ? ' font-weight="bold"' : ''} fill="${INK}">${value}</text>`;
}

function intersects(a: Box, b: Box) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Podpisy mają stałą wielkość na papierze. Odsuwamy je od sąsiadów z krótką linią prowadzącą. */
function callout(tag: string, p: Point, width: number, height: number, reserved: Box[]) {
  const w = tag.length * 5 + 6;
  for (const offset of [8, 17, 26, 38, 52]) {
    for (const dy of [0, -offset, offset]) {
      for (const dx of [offset, -w - offset]) {
        const box = { x: p.x + dx, y: p.y + dy - 6, w, h: 12 };
        if (box.x < 1 || box.x + w > width - 1 || box.y < 1 || box.y + box.h > height - 1) continue;
        if (reserved.some((other) => intersects(other, box))) continue;
        reserved.push(box);
        const end = { x: dx > 0 ? box.x : box.x + w, y: box.y + 6 };
        return (
          line(p, end, MUTED, 0.55) +
          `<rect x="${box.x}" y="${box.y}" width="${w}" height="12" rx="3" fill="#ffffff" stroke="#91aaa4" stroke-width="0.55"/>` +
          text(tag, box.x + w / 2, box.y + 9, true)
        );
      }
    }
  }
  return '';
}

function hasBand(card: DrillingCard, side: PanelFace) {
  return side !== 'A' && side !== 'B' && card.edges[side] !== null;
}

/** Rzut od zewnątrz danej ściany. Osie U,V i orientacja krawędzi pochodzą ze wspólnej projekcji. */
export function drillingFaceDiagram(card: DrillingCard, face: DrillingFace, width: number, height: number) {
  const isFace = face.face === 'A' || face.face === 'B';
  const scale = Math.min((width - 54) / face.width, (height - 46) / face.height);
  const w = face.width * scale;
  // Cienkie krawędzie na karcie dostają powiększoną wysokość; tabela podaje dokładne współrzędne.
  const h = isFace ? face.height * scale : Math.max(19, face.height * scale);
  const x = (width - w) / 2;
  const y = (height - h) / 2;
  const bl = { x, y: y + h };
  const tl = { x, y };
  const tr = { x: x + w, y };
  const br = { x: x + w, y: y + h };
  const at = (u: number, v: number) => ({ x: x + u * scale, y: y + h - (v / face.height) * h });
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${PAPER}" stroke="#728985" stroke-width="0.7"/>`,
  ];
  for (const groove of card.grooves ?? []) {
    if (face.face !== groove.face) continue;
    const fromTop = face.top === 'D2' ? groove.inset : face.height - groove.inset - groove.width;
    parts.push(
      `<rect x="${x}" y="${y + fromTop * scale}" width="${w}" height="${Math.max(0.65, groove.width * scale)}" fill="#397f77"/>`,
    );
  }
  const reserved: Box[] = [];
  function side(id: PanelFace, a: Point, b: Point, px: number, py: number) {
    const band = isFace && hasBand(card, id);
    parts.push(line(a, b, band ? ACCENT : MUTED, band ? 2.1 : 0.65), text(id, px, py, id === 'D1'));
    reserved.push({ x: px - 7, y: py - 7, w: 14, h: 9 });
  }
  side(face.top, tl, tr, x + w / 2, y - 6);
  side(face.bottom, bl, br, x + w / 2, bl.y + 12);
  side(face.left, bl, tl, x - 13, y + h / 2 + 3);
  side(face.right, br, tr, tr.x + 13, y + h / 2 + 3);
  // Znacznik zera pozostaje na zewnątrz także dla otworów tuż przy krawędzi.
  parts.push(line(bl, { x: x - 5, y: bl.y + 6 }), text('0', x - 6, bl.y + 13));
  reserved.push({ x: x - 11, y: bl.y + 5, w: 12, h: 10 });
  if (isFace && card.grain && w > 52 && h > 16) {
    const a = { x: x + w / 2 - 16, y: y + h / 2 },
      b = { x: a.x + 32, y: a.y };
    parts.push(
      line(a, b, MUTED),
      line(a, { x: a.x + 4, y: a.y - 2 }, MUTED),
      line(a, { x: a.x + 4, y: a.y + 2 }, MUTED),
      line(b, { x: b.x - 4, y: b.y - 2 }, MUTED),
      line(b, { x: b.x - 4, y: b.y + 2 }, MUTED),
    );
    reserved.push({ x: a.x, y: a.y - 3, w: 32, h: 6 });
  }
  const tags = new Map<number, string>();
  for (const row of face.rows32) {
    for (const [i, number] of row.numbers.entries()) tags.set(number, i === 0 ? `R${number}` : '');
  }
  const markers: { tag: string; p: Point }[] = [];
  const symbols: string[] = [];
  function mark(hole: DrillingHole, p: Point, series: boolean) {
    const r = series ? 1.5 : Math.max(2.1, (hole.dia * scale) / 2);
    symbols.push(marker(hole, p, r));
    reserved.push({ x: p.x - r - 1, y: p.y - r - 1, w: 2 * r + 2, h: 2 * r + 2 });
  }
  for (const hole of face.holes) {
    const p = at(hole.u, hole.v);
    mark(hole, p, tags.has(hole.number));
    const tag = tags.get(hole.number) ?? String(hole.number);
    if (tag) markers.push({ tag, p });
  }
  for (const { tag, p } of markers) parts.push(callout(tag, p, width, height, reserved));
  parts.push(...symbols, '</svg>');
  return parts.join('');
}

function marker(hole: DrillingHole, { x, y }: Point, r: number) {
  const style = `fill="#ffffff" stroke="${INK}" stroke-width="0.95"`;
  switch (fasteningSymbol(hole.purpose)) {
    case 'woodDowel':
      return `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" ${style}/>`;
    case 'camBolt':
      return `<path d="M${x},${y - r}L${x + r},${y}L${x},${y + r}L${x - r},${y}Z" ${style}/>`;
    case 'camHousing':
      return `<circle cx="${x}" cy="${y}" r="${r + 0.6}" ${style}/><circle cx="${x}" cy="${y}" r="0.9" fill="${INK}"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="${r}" ${style}/>`;
  }
}
