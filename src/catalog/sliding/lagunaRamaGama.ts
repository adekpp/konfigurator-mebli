import { selectStock } from '@/core/catalog/stock';
import type { FramedLeaf, SlidingDeriveInput, SlidingDoorSystem, SlidingTrack } from '@/core/catalog/types';
import type { Precision } from '@/core/model/cuttingService';
import { type Filling, MAX_MM } from '@/core/model/schema';
import { largestRemainder } from '@/core/numeric/distribute';
import { q } from '@/core/numeric/round';
import { EPS } from '@/core/numeric/tolerance';

// RAMA na torze GAMA, s. 1. Kolejne kolumny tabeli dotyczą 2–8 skrzydeł.
const BOARD = [-12, -2, 9, 20, 31, 41, 52];
const GLASS = [5, 25, 45, 65, 85, 104, 124];
type Section = Pick<Filling, 'kind' | 'height'>;
const DEFAULT: Section = { kind: 'board', height: { flex: 1 } };

function frameSections(
  fillings: readonly Section[],
  leafH: number,
  boardWidth: number,
  glassWidth: number,
  precision: Precision,
): FramedLeaf | undefined {
  const first = fillings[0] ?? DEFAULT;
  const sections = fillings.length ? fillings : [first];
  const last = sections.at(-1) ?? first;
  const mixed =
    sections.some((section) => section.kind === 'board') && sections.some((section) => section.kind !== 'board');
  // Tabela dla n=2 jest zaokrąglona niezależnie dla szkła i płyty. Jeden łącznik ma fizycznie jedną długość.
  const nominalRail = mixed
    ? (boardWidth - 29 + (glassWidth - 38)) / 2
    : first.kind === 'board'
      ? boardWidth - 29
      : glassWidth - 38;
  const railLength = q(nominalRail, precision);
  if (
    mixed &&
    (Math.abs(railLength + 29 - boardWidth) > 0.5 + EPS || Math.abs(railLength + 38 - glassWidth) > 0.5 + EPS)
  )
    return undefined;
  const endInset = (section: Section) => (section.kind === 'board' ? 40.5 : 36);
  // Łącznik 88870000. L1, s. 1 wymiaruje bezpośrednio styk płyta/szkło (6,2 mm).
  // Dla jednakowych wypełnień tabela przekrojów tego samego łącznika, s. 3, podaje odległości od osi.
  const joints = sections.slice(1).map((next, i) => {
    const boardBelow = sections[i]?.kind === 'board';
    const boardAbove = next.kind === 'board';
    if (boardBelow && boardAbove) return { lower: 5.6, upper: 5.6 };
    if (!boardBelow && !boardAbove) return { lower: 1.1, upper: 1.1 };
    return boardBelow ? { lower: 5.6, upper: 0.6 } : { lower: 0.6, upper: 5.6 };
  });
  const available = q(
    leafH - endInset(first) - endInset(last) - joints.reduce((total, j) => total + j.lower + j.upper, 0),
    precision,
    'down',
  );
  const fixed = sections.reduce((sum, section) => sum + ('mm' in section.height ? section.height.mm : 0), 0);
  const weights = sections.flatMap(({ height }) => ('flex' in height ? [height.flex] : []));
  const remainder = available - fixed;
  if (
    remainder < -EPS ||
    (!weights.length && Math.abs(remainder) > EPS) ||
    sections.some(({ height }) => 'mm' in height && Math.abs(q(height.mm, precision) - height.mm) > EPS)
  )
    return undefined;
  const heights = weights.length ? largestRemainder(Math.max(0, remainder), weights, precision) : [];
  let flex = 0;
  let y = endInset(first);
  const dividerCentres: number[] = [];
  const parts = sections.map((section, i) => {
    const height = 'mm' in section.height ? section.height.mm : (heights[flex++] ?? 0);
    const width = railLength + (section.kind === 'board' ? 29 : 38);
    const result = { y, height, width };
    y += height;
    const joint = joints[i];
    if (joint) {
      dividerCentres.push(y + joint.lower);
      y += joint.lower + joint.upper;
    }
    return result;
  });
  // Każda krawędź musi wystawać z obu kieszeni profili, również w bardzo niskim segmencie.
  if (
    parts.some((part, i) => {
      const board = sections[i]?.kind === 'board';
      const lowerOverlap = i === 0 ? 48.8 - endInset(first) : 14 - (joints[i - 1]?.upper ?? 0);
      const upperOverlap = i === parts.length - 1 ? 48.8 - endInset(last) : 14 - (joints[i]?.lower ?? 0);
      return part.height <= lowerOverlap + upperOverlap || part.width <= (board ? 29 : 38);
    })
  )
    return undefined;
  return {
    sections: parts,
    dividerCentres,
    railLength,
    handleWidth: 28,
    handleDepth: 29,
    railHeight: 48.8,
    railDepth: 20.5,
    dividerHeight: 28,
  };
}

export const deriveLagunaRamaGama: SlidingDoorSystem['derive'] = (
  input: SlidingDeriveInput,
  { system, trackStock },
) => {
  const { s, h, precision = 1 } = input;
  const n = input.n === 'auto' ? Math.max(2, Math.ceil(s / 1000)) : input.n;
  const boardOffset = BOARD[n - 2],
    glassOffset = GLASS[n - 2];
  if (
    ![s, h].every((v) => Number.isFinite(v) && v > 0 && v <= MAX_MM) ||
    boardOffset === undefined ||
    glassOffset === undefined
  )
    return undefined;
  const overlap = 34;
  const leafW = (s + (n - 1) * overlap) / n;
  const leafH = q(h - 47, precision, 'down');
  // Wiercenia prowadników min. 65 mm od końców; dwie pozycje muszą pozostać rozłączne.
  if (leafW <= 130 || leafH <= 97.6 || (n > 2 && 2 * (leafW - overlap) < leafW)) return undefined;
  const boardWidth = (s + boardOffset) / n;
  const glassWidth = (s + glassOffset) / n;
  const channels = Array.from({ length: n }, (_, i) => i % 2);
  const leaves = channels.map((channel, i) => {
    const x0 = i * (leafW - overlap);
    const frame = frameSections(input.leaves?.[i]?.fillings ?? [], leafH, boardWidth, glassWidth, precision);
    return { x0, x1: x0 + leafW, channel, ...(frame ? { frame } : {}) };
  });
  const tracks: SlidingTrack[] = (['top', 'bottom'] as const).map((position) => ({
    position,
    itemId: position === 'top' ? system.topTrackItemId : system.bottomTrackItemId,
    section:
      position === 'top'
        ? { depth: 77.2, height: 40, frontOffset: 0 }
        : { depth: 51.7, height: 15.3, frontOffset: 13.5 },
    length: s,
    stockLength: selectStock(s, trackStock[position]),
    screws: [],
  }));
  return {
    n,
    leafW,
    leafH,
    leafT: system.fillingT,
    topInset: 26,
    channelPitch: 38,
    channels,
    leaves,
    tracks,
    overlapCentres: leaves.slice(1).map((l) => l.x0 + overlap / 2),
    frontClearance: system.trackZone + 15,
    aboveCarcass: system.aboveCarcass,
    filling: { h: q(h - 128, precision, 'down'), w: q(boardWidth, precision) },
  };
};
