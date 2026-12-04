import { type FasteningSymbol, fasteningGlyph } from '@/catalog/fasteningSymbols';
import type { AssemblyStep } from '@/core/assembly/types';
import type { Panel } from '@/core/engine/types';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import type { Vec3 } from '@/core/geometry/vec';
import type { SceneBox } from '@/render/scene/buildSceneModel';

const INK = '#235e50';
type Point = { x: number; y: number };

const n = (value: number) => Number(value.toFixed(1));
const at = (p: Point) => `${n(p.x)} ${n(p.y)}`;
function line(a: Point, b: Point, color: string, width: number, dash = '') {
  return `<path d="M ${at(a)} L ${at(b)}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
}

export function arrow(svg: string[], from: Point, to: Point) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 8) return;
  const ux = dx / length,
    uy = dy / length,
    head = 23,
    shaft = Math.max(75, length);
  const a = { x: to.x - ux * shaft, y: to.y - uy * shaft };
  const b = { x: to.x - ux * head - uy * head * 0.54, y: to.y - uy * head + ux * head * 0.54 };
  const c = { x: to.x - ux * head + uy * head * 0.54, y: to.y - uy * head - ux * head * 0.54 };
  svg.push(
    line(a, to, '#ffffff', 13),
    line(a, to, INK, 7),
    `<path d="M ${at(to)} L ${at(b)} L ${at(c)} Z" fill="${INK}"/>`,
  );
}

export function target(svg: string[], point: Point, r: number, symbol?: FasteningSymbol, hidden = false) {
  const { x, y } = point;
  const shape =
    symbol === 'woodDowel'
      ? `<rect x="${n(x - r)}" y="${n(y - r)}" width="${2 * r}" height="${2 * r}"`
      : symbol === 'camBolt'
        ? `<path d="M${n(x)} ${n(y - r)}L${n(x + r)} ${n(y)}L${n(x)} ${n(y + r)}L${n(x - r)} ${n(y)}Z"`
        : `<circle cx="${n(x)}" cy="${n(y)}" r="${r}"`;
  svg.push(
    `${shape} fill="${hidden ? 'none' : '#ffffff'}" stroke="#193b39" stroke-width="4"${hidden ? ' stroke-dasharray="6 4"' : ''}/>`,
    ...(symbol === 'camHousing' ? [`<circle cx="${n(x)}" cy="${n(y)}" r="3.5" fill="#193b39"/>`] : []),
  );
}

function label(x: number, y: number, text: string, size: number, bold = false, right = false) {
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<text x="${n(x)}" y="${n(y)}" font-family="Roboto" font-size="${n(size)}" fill="#294c42"${right ? ' text-anchor="end"' : ''}${bold ? ' font-weight="bold"' : ''}>${escaped}</text>`;
}

export function legend(svg: string[], ctx: CanvasRenderingContext2D, left: string, right: string) {
  const { width, height } = ctx.canvas;
  const baseline = height - 32;
  ctx.font = 'bold 37px Arial, sans-serif';
  const leftSize = 37 * Math.min(1, (width * 0.57) / Math.max(1, ctx.measureText(left).width));
  ctx.font = '30px Arial, sans-serif';
  const rightSize = 30 * Math.min(1, (width * 0.38) / Math.max(1, ctx.measureText(right).width));
  svg.push(
    `<rect x="0" y="${height - 88}" width="${width}" height="88" fill="#eff3f0"/>`,
    label(65, baseline, left, leftSize, true),
    label(width - 65, baseline, right, rightSize, false, true),
  );
}

const fittingLabels: Record<FasteningSymbol, string> = {
  confirmat: 'Konfirmat',
  camHousing: 'Mimośród',
  camBolt: 'Trzpień M200',
  woodDowel: 'Kołek',
};

/** Czytelne sylwetki dokręcanych okuć, poza obwiednią rysunku montażowego. */
export function fittingsGuide(svg: string[], y: number, fittings: readonly { symbol: FasteningSymbol; qty: number }[]) {
  for (const [index, { symbol, qty }] of fittings.entries()) {
    const x = 65 + index * 480;
    svg.push(
      `<rect x="${x}" y="${y}" width="456" height="112" rx="14" fill="#f3f6f3" stroke="#b3c5bf" stroke-width="2"/>`,
      `<g transform="translate(${x + 19},${y + 27}) scale(1.55)">${fasteningGlyph(symbol, '#294c42', '#c2d4d0')}</g>`,
      label(x + 155, y + 66, `${qty} × ${fittingLabels[symbol]}`, 29, true),
    );
    target(svg, { x: x + 421, y: y + 54 }, 12, symbol);
  }
}
export function checkAnnotations(
  svg: string[],
  step: AssemblyStep,
  panels: readonly Panel[],
  visible: ReadonlySet<string>,
  boxes: readonly SceneBox[],
  sample: Panel | undefined,
  project: (p: Vec3) => Point,
) {
  let hint = '';
  if (step.titleKey === 'assembly.standLeft' && sample) {
    const b = panelWorldBox(sample.placement, sample);
    const support = project({ x: b.max.x, y: b.min.y + 0.45 * (b.max.y - b.min.y), z: (b.min.z + b.max.z) / 2 });
    for (const sign of [-1, 1]) arrow(svg, { x: support.x + sign * 135, y: support.y + 80 }, support);
    hint = 'Ustabilizuj bok w obu kierunkach';
  }
  if (step.phase === 'P4' && step.camera.pose === 'standing' && step.titleKey === 'assembly.attachPanel' && sample) {
    const b = panelWorldBox(sample.placement, sample);
    if (['top', 'bottom', 'fixedShelf'].includes(sample.role)) {
      const end = project({ x: b.max.x - 0.1 * (b.max.x - b.min.x), y: b.min.y, z: (b.min.z + b.max.z) / 2 });
      arrow(svg, { x: end.x, y: end.y + 90 }, end);
      hint = 'Podeprzyj wolny koniec do czasu skręcenia';
    }
  }
  if (step.action === 'square') {
    const sides = panels
      .filter((panel) => visible.has(panel.key) && (panel.role === 'sideLeft' || panel.role === 'sideRight'))
      .map((panel) => panelWorldBox(panel.placement, panel));
    if (sides.length) {
      const x0 = Math.min(...sides.map((s) => s.min.x)),
        x1 = Math.max(...sides.map((s) => s.max.x));
      const y0 = Math.min(...sides.map((s) => s.min.y)),
        y1 = Math.max(...sides.map((s) => s.max.y));
      const z = Math.min(...sides.map((s) => s.min.z));

      for (const [a, b] of [
        [
          { x: x0, y: y0, z },
          { x: x1, y: y1, z },
        ],
        [
          { x: x0, y: y1, z },
          { x: x1, y: y0, z },
        ],
      ] as const) {
        const p = project(a),
          q = project(b);
        svg.push(line(p, q, INK, 4, '17 11'));
      }

      hint = 'Obie przekątne równe';
    }
  }
  if (step.action === 'adjust') {
    for (const key of step.camera.focus) {
      const leaf = boxes.find((box) => box.partKey === key && /-WP(?::|$)/.test(key));
      if (!leaf) continue;
      const centre = project(leaf.centre);
      const span = 62;
      arrow(svg, { x: centre.x - 12, y: centre.y }, { x: centre.x - span - 12, y: centre.y });
      arrow(svg, { x: centre.x + 12, y: centre.y }, { x: centre.x + span + 12, y: centre.y });
    }
    hint = 'Sprawdź przesuw skrzydeł';
  }
  if (step.action === 'level') {
    const top = panels.find((part) => step.camera.focus.includes(part.key) && part.role === 'top');
    if (top) {
      const { min, max } = panelWorldBox(top.placement, top);
      const a = project({ x: min.x, y: max.y, z: max.z }),
        b = project({ x: max.x, y: max.y, z: max.z }),
        c = project({ x: max.x, y: 0, z: max.z });
      svg.push(line(a, b, INK, 7), line(b, c, INK, 7));
    }
    hint =
      step.titleKey === 'assembly.moveUpright'
        ? 'Transport pionowo · utrzymaj stężenia'
        : 'Sprawdź poziom wieńca i pion boku';
  }
  if (step.action === 'seat') {
    const topKey = step.camera.focus.find((key) => key.endsWith('/top'));
    const top = panels.find((part) => part.key === topKey);
    if (top) {
      const { min, max } = panelWorldBox(top.placement, top);
      for (const fraction of [0.2, 0.8]) {
        const point = project({ x: min.x + fraction * (max.x - min.x), y: max.y, z: max.z });
        arrow(svg, { x: point.x, y: point.y - 80 }, point);
      }
      hint = 'Opuść nadstawkę pionowo na przygotowane podparcie';
    }
  }
  if (step.action === 'lay' && sample) {
    const edge = toWorld(sample.placement, { x: sample.l / 2, y: 0, z: sample.t });
    const p = project(edge);
    const tag = { x: p.x - 100, y: p.y + 96 };
    arrow(svg, tag, p);
    svg.push(label(tag.x - 54, tag.y + 14, 'D1', 34, true));
    hint = sample.edges.D1 ? 'Lico A do góry · oklejona krawędź D1' : 'Lico A do góry · krawędź D1';
  }

  return hint;
}
