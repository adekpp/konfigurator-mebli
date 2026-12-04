import { approxEq } from '@/core/numeric/tolerance';
import type { Board } from './types';

/** Gemini przyjmuje laminowaną płytę wiórową o nominalnej grubości podanej dla systemu. */
export function matchesSlidingFillingBoard(board: Board, fillingThickness: number): boolean {
  return board.kind === 'chipboard' && approxEq(board.tNom, fillingThickness);
}
