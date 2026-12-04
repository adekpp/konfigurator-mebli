import type { Size } from '../../model/schema';
import { largestRemainder } from '../../numeric/distribute';
import { EPS } from '../../numeric/tolerance';

export interface SplitAxisSpan {
  readonly start: number;
  readonly end: number;
}

interface SplitAxisDivider {
  readonly thickness: number;
  /** Oś przypiętego dzielnika w tych samych współrzędnych co granice podziału. */
  readonly center?: number;
}

interface SplitAxisInput extends SplitAxisSpan {
  readonly sizes: readonly Size[];
  readonly dividers: readonly SplitAxisDivider[];
  readonly precision: number;
}

type SplitAxisFailure = {
  readonly ok: false;
  readonly reason:
    | 'invalidBounds'
    | 'invalidInput'
    | 'invalidAnchor'
    | 'segmentOverconstrained'
    | 'segmentUnderconstrained'
    | 'nonPositiveChild';
  /** Indeks kotwicy albo pierwszej komórki, której dotyczy błąd. */
  readonly index?: number;
};

export type SplitAxisResult =
  | {
      readonly ok: true;
      readonly children: readonly SplitAxisSpan[];
      readonly dividers: readonly SplitAxisSpan[];
    }
  | SplitAxisFailure;

/** Kotwice dzielą oś na niezależne odcinki. W każdym rozmiary stałe i grubości dzielników mają pierwszeństwo. */
export function solveSplitAxis(input: SplitAxisInput): SplitAxisResult {
  const { start, end, sizes, dividers, precision } = input;
  const extent = end - start;
  if (!Number.isFinite(extent) || extent <= EPS) {
    return { ok: false, reason: 'invalidBounds' };
  }
  if (
    !Number.isFinite(precision) ||
    precision <= 0 ||
    !Number.isSafeInteger(Math.floor(extent / precision)) ||
    sizes.length === 0 ||
    sizes.length !== dividers.length + 1 ||
    sizes.some((size) => {
      const value = 'mm' in size ? size.mm : size.flex;
      return !Number.isFinite(value) || value <= 0;
    }) ||
    dividers.some(({ thickness }) => !Number.isFinite(thickness) || thickness < 0)
  ) {
    return { ok: false, reason: 'invalidInput' };
  }

  const children: SplitAxisSpan[] = [];
  const dividerSpans: SplitAxisSpan[] = [];

  function solveSegment(from: number, through: number, left: number, right: number): SplitAxisFailure | undefined {
    const segmentSizes = sizes.slice(from, through + 1);
    const segmentDividers = dividers.slice(from, through);
    const weights: number[] = [];
    let remaining = right - left;
    for (const { thickness } of segmentDividers) remaining -= thickness;
    for (const size of segmentSizes) {
      if ('mm' in size) remaining -= size.mm;
      else weights.push(size.flex);
    }
    if (remaining < -EPS) return { ok: false, reason: 'segmentOverconstrained', index: from };
    if (weights.length === 0 && remaining > EPS) return { ok: false, reason: 'segmentUnderconstrained', index: from };

    const flex = weights.length > 0 ? largestRemainder(Math.max(0, remaining), weights, precision) : [];
    let nextFlex = 0;
    let cursor = left;
    for (const [index, size] of segmentSizes.entries()) {
      // Domknięcie na znanej granicy usuwa szum numeryczny od sumowania kolejnych wymiarów.
      const length = 'mm' in size ? size.mm : (flex[nextFlex++] ?? 0);
      const childEnd = index === segmentSizes.length - 1 ? right : cursor + length;
      if (childEnd - cursor <= EPS) return { ok: false, reason: 'nonPositiveChild', index: from + index };

      children.push({ start: cursor, end: childEnd });
      const divider = segmentDividers[index];
      if (divider !== undefined) {
        cursor = childEnd + divider.thickness;
        dividerSpans.push({ start: childEnd, end: cursor });
      }
    }
  }

  let segmentStart = start;
  let firstChild = 0;
  for (const [index, { center, thickness }] of dividers.entries()) {
    if (center === undefined) continue;
    const left = center - thickness / 2;
    const right = center + thickness / 2;
    if (!Number.isFinite(center) || left <= segmentStart + EPS || right >= end - EPS) {
      return { ok: false, reason: 'invalidAnchor', index };
    }
    const failure = solveSegment(firstChild, index, segmentStart, left);
    if (failure) return failure;

    dividerSpans.push({ start: left, end: right });
    segmentStart = right;
    firstChild = index + 1;
  }

  return (
    solveSegment(firstChild, sizes.length - 1, segmentStart, end) ?? {
      ok: true,
      children,
      dividers: dividerSpans,
    }
  );
}
