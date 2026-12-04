/*! @license MIT License

Copyright (c) 2026 wood-cutting-optimizer contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
/**
 * Adaptacja optimizer2d.ts z Nagatani/wood-cutting-optimizer (MIT, plik LICENSE).
 * Commit f6a19fd4bb3d0e9d772f0705b493e572af056fb3. Wariant dla jednego formatu
 * arkusza: dopasowanie po krótszym wolnym boku i dwa warianty cięcia gilotynowego.
 */
import type { NestingInput, NestingPart, NestingRect, NestingResult, NestingSheet } from '../nester';

const EPS = 1e-9;

interface Fit {
  sheet: NestingSheet;
  free: NestingRect;
  rotated: boolean;
  width: number;
  height: number;
  score: number;
}

function findBestFit(sheets: readonly NestingSheet[], part: NestingPart): Fit | undefined {
  let best: Fit | undefined;
  for (const sheet of sheets) {
    for (const free of sheet.waste) {
      for (const rotated of [false, true]) {
        if (rotated && (part.grainLocked || part.width === part.height)) continue;
        const width = rotated ? part.height : part.width;
        const height = rotated ? part.width : part.height;
        const remainingWidth = free.width - width;
        const remainingHeight = free.height - height;
        if (remainingWidth < -EPS || remainingHeight < -EPS) continue;
        const score = Math.min(remainingWidth, remainingHeight);
        if (!best || score < best.score) best = { sheet, free, rotated, width, height, score };
      }
    }
  }
  return best;
}

function placePart(part: NestingPart, fit: Fit, kerf: number, shorterAxisFirst: boolean): void {
  const { sheet, free, rotated, width, height } = fit;
  const { x, y } = free;
  sheet.placements.push({ id: part.id, label: part.label, x, y, width, height, rotated });
  sheet.waste.splice(sheet.waste.indexOf(free), 1);

  const leftoverWidth = free.width - width;
  const leftoverHeight = free.height - height;
  const horizontalFirst = shorterAxisFirst ? leftoverWidth <= leftoverHeight : leftoverWidth > leftoverHeight;
  const horizontalCut = { type: 'horizontal' as const, x, y: y + height, length: horizontalFirst ? free.width : width };
  const verticalCut = { type: 'vertical' as const, x: x + width, y, length: horizontalFirst ? height : free.height };
  if (horizontalFirst && leftoverHeight > EPS) sheet.cuts.push(horizontalCut);
  if (leftoverWidth > EPS) sheet.cuts.push(verticalCut);
  if (!horizontalFirst && leftoverHeight > EPS) sheet.cuts.push(horizontalCut);

  if (leftoverWidth - kerf > EPS) {
    sheet.waste.push({ x: x + width + kerf, y, width: leftoverWidth - kerf, height: verticalCut.length });
  }
  if (leftoverHeight - kerf > EPS) {
    sheet.waste.push({ x, y: y + height + kerf, width: horizontalCut.length, height: leftoverHeight - kerf });
  }
}

function pack(input: NestingInput, parts: readonly NestingPart[], shorterAxisFirst: boolean): NestingResult {
  const result: NestingResult = { sheets: [], unplaced: [] };
  const { trim, kerf } = input;
  const usable = { x: trim, y: trim, width: input.sheetWidth - 2 * trim, height: input.sheetHeight - 2 * trim };
  for (const part of parts) {
    let fit = findBestFit(result.sheets, part);
    if (!fit) {
      const sheet: NestingSheet = { placements: [], cuts: [], waste: [usable] };
      fit = findBestFit([sheet], part);
      if (!fit) {
        result.unplaced.push(part);
        continue;
      }
      result.sheets.push(sheet);
    }
    placePart(part, fit, kerf, shorterAxisFirst);
  }
  return result;
}

/** Sortowanie malejąco wg pola i dłuższego boku, jak w podstawowej heurystyce upstreamu. */
export function nestSheets(input: NestingInput): NestingResult {
  const { sheetWidth, sheetHeight, trim, kerf } = input;
  if (
    ![sheetWidth, sheetHeight, trim, kerf].every(Number.isFinite) ||
    trim < 0 ||
    kerf < 0 ||
    sheetWidth <= 2 * trim ||
    sheetHeight <= 2 * trim
  ) {
    return { sheets: [], unplaced: [...input.parts] };
  }
  const valid: NestingPart[] = [];
  const invalid: NestingPart[] = [];
  for (const part of input.parts) {
    if (Number.isFinite(part.width) && Number.isFinite(part.height) && part.width > 0 && part.height > 0) {
      valid.push(part);
    } else {
      invalid.push(part);
    }
  }
  valid.sort(
    (a, b) => b.width * b.height - a.width * a.height || Math.max(b.width, b.height) - Math.max(a.width, a.height),
  );
  const shorter = pack(input, valid, true);
  const longer = pack(input, valid, false);
  const result = shorter.sheets.length <= longer.sheets.length ? shorter : longer;
  return { sheets: result.sheets, unplaced: result.unplaced.concat(invalid) };
}
