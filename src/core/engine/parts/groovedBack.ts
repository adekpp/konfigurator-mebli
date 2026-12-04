import type { Board } from '@/core/catalog/types';
import { panelWorldBox, placementFromBoxMin } from '@/core/geometry/panelFrame';
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import type { Construction } from '@/core/model/schema';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';
import type { Opening, Panel, PanelGroove } from '../types';
import { createPanel } from './panel';

type GrooveSpec = NonNullable<NonNullable<Construction['back']>['groove']>;
export const DEFAULT_BACK_GROOVE: GrooveSpec = { w: 4, d: 6, inset: 10 };
const END_PLAY = 1;

export function grooveFits(groove: GrooveSpec, backT: number, panelT: number, depth: number) {
  return (
    groove.w > backT &&
    groove.d > END_PLAY &&
    panelT - groove.d >= 2 &&
    groove.inset >= 2 &&
    groove.inset + groove.w < depth
  );
}

interface GroovedBackInput {
  prefix: string;
  opening: Opening;
  board: Board;
  carcass: readonly Panel[];
  interior: readonly Panel[];
  groove: GrooveSpec;
  service: CuttingServiceProfile;
}

interface Support {
  panel: Panel;
  left: number;
  right: number;
}

/** Krawędź HDF wchodzi w rowek, z 1 mm miejsca do dna. Każdy odcinek jest podparty na czterech krawędziach. */
export function groovedBack(
  input: GroovedBackInput,
):
  | { ok: true; carcass: Panel[]; interior: Panel[]; backs: Panel[] }
  | { ok: false; reason: 'sheet' | 'partition' | 'dimensions' } {
  const { opening, board, groove, service, prefix } = input;
  const { precision, sheet, trim } = service;
  const embed = groove.d - END_PLAY;
  const minY = opening.y0 - embed;
  const length = q(opening.y1 + embed - minY, precision, 'down');
  const maxWidth = Math.min(board.sheet.w, sheet.w) - 2 * trim;
  if (length <= opening.y1 - opening.y0 || maxWidth <= 0 || length > Math.min(board.sheet.l, sheet.l) - 2 * trim + EPS)
    return { ok: false, reason: 'sheet' };

  const candidates: Support[] = [];
  for (const panel of input.interior) {
    if (panel.role !== 'partition' || panel.t - 2 * groove.d < 2) continue;
    const box = panelWorldBox(panel.placement, panel);
    if (Math.abs(box.min.y - opening.y0) <= EPS && opening.y1 - box.max.y <= precision + EPS) {
      candidates.push({ panel, left: box.min.x, right: box.max.x });
    }
  }
  candidates.sort((a, b) => a.left - b.left);
  const used = new Set<string>();
  const backs: Panel[] = [];
  const endX = opening.x1 + embed;
  let startX = opening.x0 - embed;
  const segments: { start: number; end: number }[] = [];
  while (q(endX - startX, precision, 'down') > maxWidth + EPS) {
    const reachable = candidates.filter(
      (s) => s.left > startX + embed && q(s.left + embed - startX, precision, 'down') <= maxWidth + EPS,
    );
    // Gdy reszta zmieści się na jednym arkuszu, wybieramy styk najbliżej środka.
    const middle = (startX + endX) / 2;
    const balanced = reachable
      .filter((s) => q(endX - (s.right - embed), precision, 'down') <= maxWidth + EPS)
      .sort((a, b) => Math.abs((a.left + a.right) / 2 - middle) - Math.abs((b.left + b.right) / 2 - middle));
    const support = balanced[0] ?? reachable.at(-1);
    if (!support) return { ok: false, reason: candidates.length ? 'sheet' : 'partition' };
    segments.push({ start: startX, end: support.left + embed });
    used.add(support.panel.key);
    startX = support.right - embed;
  }
  segments.push({ start: startX, end: endX });
  for (const [i, segment] of segments.entries()) {
    const width = q(segment.end - segment.start, precision, 'down');
    if (width <= 0 || segment.end - segment.start - width >= 2 * embed) return { ok: false, reason: 'dimensions' };
    backs.push(
      createPanel({
        key: segments.length === 1 ? `${prefix}/back` : `${prefix}/back:${i + 1}`,
        role: 'back',
        boardId: board.id,
        l: length,
        w: width,
        t: board.tAct,
        min: {
          x: segment.start + (segment.end - segment.start - width) / 2,
          y: minY + (opening.y1 + embed - minY - length) / 2,
          z: opening.zRear + groove.inset + (groove.w - board.tAct) / 2,
        },
      }),
    );
  }

  function cut(panel: Panel, faces: readonly PanelGroove['face'][]): Panel {
    const rear = panelWorldBox(panel.placement, panel).min.z;
    return {
      ...panel,
      grooves: faces.map((face) => ({
        face,
        inset: opening.zRear + groove.inset - rear,
        width: groove.w,
        depth: groove.d,
        by: service.services.groove ? 'service' : 'diy',
      })),
    };
  }
  const carcass = input.carcass.map((p) =>
    ['sideLeft', 'sideRight', 'top', 'bottom'].includes(p.role) ? cut(p, ['A']) : p,
  );
  const interior = input.interior.map((p) => {
    if (!used.has(p.key)) return p;
    const box = panelWorldBox(p.placement, p);
    const w = q(box.max.z - opening.zRear, precision, 'down');
    const size = { ...p, w };
    const placement = placementFromBoxMin(p.placement.axes, size, { ...box.min, z: box.max.z - w });
    return cut({ ...size, placement }, ['A', 'B']);
  });
  return { ok: true, carcass, interior, backs };
}
