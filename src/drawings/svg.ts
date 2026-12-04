import metrics from './font-metrics.json';
import type { Drawing, DrawingEntity, DrawingLayer, Point2 } from './ir';

const PALETTE = {
  back: { stroke: 'none', fill: '#f5f2eb', weight: 0 },
  structure: { stroke: '#393630', fill: '#e8e1d3', weight: 0.06 },
  interior: { stroke: '#474139', fill: '#e3d8c6', weight: 0.05 },
  fitting: { stroke: '#656861', fill: 'none', weight: 0.1 },
  door: { stroke: '#433e34', fill: '#dacbb4', weight: 0.07 },
  rearDoor: { stroke: '#51493d', fill: '#ebe2d3', weight: 0.06 },
  highlight: { stroke: '#9a5522', fill: 'none', weight: 0.18 },
  dimension: { stroke: '#57554c', fill: 'none', weight: 0.04 },
} as const satisfies Record<DrawingLayer['style'], { stroke: string; fill: string; weight: number }>;

const WIDTHS: Readonly<Record<string, number>> = metrics;

function escapeXml(value: string): string {
  return Array.from(value, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&apos;';
      default: {
        const code = character.codePointAt(0) ?? 0;
        const invalid = (code < 32 && code !== 9 && code !== 10 && code !== 13) || (code >= 0xd800 && code <= 0xdfff);
        return invalid || code === 0xfffe || code === 0xffff ? '�' : character;
      }
    }
  }).join('');
}

function n(value: number): string {
  if (!Number.isFinite(value)) throw new RangeError('Współrzędne SVG muszą być liczbami skończonymi');
  return String(Number(value.toFixed(3)));
}

function line(from: Point2, to: Point2): string {
  return `<line x1="${n(from.x)}" y1="${n(-from.y)}" x2="${n(to.x)}" y2="${n(-to.y)}"/>`;
}

function label(position: Point2, value: string, size: number, vertical = false, halo = false): string {
  const coordinates = `${n(position.x)} ${n(-position.y)}`;
  const rotation = vertical ? ` transform="rotate(-90 ${coordinates})"` : '';
  const outline = halo
    ? `stroke="#fff" stroke-width="${n(size * 0.22)}" stroke-linejoin="round" paint-order="stroke"`
    : 'stroke="none"';
  return `<text x="${n(position.x)}" y="${n(-position.y)}" font-size="${n(size)}" text-anchor="middle" fill="#393630" ${outline}${rotation}>${escapeXml(value)}</text>`;
}

function dimension(entity: Extract<DrawingEntity, { kind: 'dimension' }>, size: number): string {
  const { axis, from, to, at } = entity;
  const horizontal = axis === 'x';
  const start = from[axis];
  const end = to[axis];
  const distance = Math.abs(end - start);
  const tick = Math.min(size * 0.13, distance * 0.18);
  const atPoint = (value: number, cross: number): Point2 =>
    horizontal ? { x: value, y: cross } : { x: cross, y: value };
  const a = atPoint(start, at);
  const b = atPoint(end, at);
  const extend = (origin: Point2, position: Point2) => {
    const offset = horizontal ? position.y - origin.y : position.x - origin.x;
    return line(origin, atPoint(origin[axis], at + Math.sign(offset) * tick * 1.4));
  };
  const tickAt = (value: number) => line(atPoint(value - tick, at - tick), atPoint(value + tick, at + tick));
  const labelWidth = Array.from(entity.label).reduce((sum, char) => sum + (WIDTHS[char] ?? 0.65), 0);
  const labelSize = Math.min(size, (distance * 0.82) / Math.max(labelWidth, 1));
  const middle = (start + end) / 2;
  const position = horizontal ? { x: middle, y: at + labelSize * 0.26 } : { x: at - labelSize * 0.26, y: middle };
  return [
    extend(from, a),
    extend(to, b),
    line(a, b),
    tickAt(start),
    tickAt(end),
    label(position, entity.label, labelSize, !horizontal, entity.halo),
  ].join('');
}

function renderEntity(entity: DrawingEntity, textSize: number, interactive: boolean): string {
  switch (entity.kind) {
    case 'line':
      return line(entity.from, entity.to);
    case 'rectangle': {
      const { min, max } = entity.bounds;
      const palette = { board: '#dfcbb1', mirror: '#bdcfd5', glass: '#e4f2ef', profile: '#a5abaa' };
      const fill = entity.surface
        ? ` fill="${palette[entity.surface]}"${entity.surface === 'glass' ? ' fill-opacity="0.48"' : ''}`
        : '';
      const action =
        interactive && entity.part
          ? ` data-part-key="${escapeXml(entity.part.key)}" role="button" tabindex="0" aria-label="${escapeXml(entity.part.label)}"`
          : '';
      const rect = `<rect${fill}${action} x="${n(min.x)}" y="${n(-max.y)}" width="${n(max.x - min.x)}" height="${n(max.y - min.y)}"/>`;
      if (entity.surface !== 'mirror' && entity.surface !== 'glass') return rect;
      const w = max.x - min.x,
        h = max.y - min.y,
        length = Math.min(w * 0.18, h * 0.16);
      const x = min.x + w * 0.66,
        y = min.y + h * 0.66;
      const gleam = (offset: number) => line({ x: x + offset, y }, { x: x + length + offset, y: y + length });
      return `${rect}<g pointer-events="none" stroke="#fff">${gleam(0)}${gleam(length * 0.23)}</g>`;
    }
    case 'circle':
      return `<circle cx="${n(entity.centre.x)}" cy="${n(-entity.centre.y)}" r="${n(entity.radius)}"/>`;
    case 'text':
      return label(entity.position, entity.value, entity.fontSize ?? textSize);
    case 'dimension':
      return dimension(entity, textSize);
  }
}

/** Samodzielny SVG. Znaczniki i styl pochodzą z renderera, a tekst jest kodowany jako XML. */
export function toSvgString(drawing: Drawing, size?: { width: number; height: number }, interactive = false): string {
  const { min, max } = drawing.bounds;
  const viewBox = [min.x, -max.y, max.x - min.x, max.y - min.y].map(n).join(' ');
  const dimensions = size ? ` width="${n(size.width)}" height="${n(size.height)}"` : '';
  const layers = drawing.layers.flatMap((layer) => {
    if (!layer.entities.length) return [];
    const { stroke, fill, weight } = PALETTE[layer.style];
    return [
      `  <g data-layer="${escapeXml(layer.name)}" stroke="${stroke}" fill="${fill}" stroke-width="${n(weight * drawing.textSize)}">`,
      ...layer.entities.map((entity) => `    ${renderEntity(entity, drawing.textSize, interactive)}`),
      '  </g>',
    ];
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" role="${interactive ? 'group' : 'img'}"${dimensions} viewBox="${viewBox}" font-family="Roboto, Arial, sans-serif">`,
    `  <title>${escapeXml(drawing.title)}</title>`,
    ...layers,
    '</svg>',
    '',
  ].join('\n');
}
