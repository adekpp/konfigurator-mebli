import { nestSheets } from './vendor/guillotine';

/** Jedna fizyczna sztuka, z wymiarami do cięcia w mm. Oś X arkusza biegnie wzdłuż słojów. */
export interface NestingPart {
  id: string;
  label: string;
  width: number;
  height: number;
  grainLocked: boolean;
}

/** Jeden materiał i jeden format arkusza brutto. Okrawanie dotyczy każdej krawędzi. */
export interface NestingInput {
  sheetWidth: number;
  sheetHeight: number;
  trim: number;
  kerf: number;
  parts: readonly NestingPart[];
}

export interface NestingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NestingPlacement extends NestingRect {
  id: string;
  label: string;
  rotated: boolean;
}

/** Krawędź cięcia od strony zachowanej formatki, we współrzędnych arkusza brutto. */
export interface NestingCut {
  type: 'horizontal' | 'vertical';
  x: number;
  y: number;
  length: number;
}

export interface NestingSheet {
  placements: NestingPlacement[];
  /** Cięcia w kolejności wykonania, po okrawaniu arkusza. */
  cuts: NestingCut[];
  /** Pozostałe prostokąty w obszarze roboczym po odjęciu rzazu. */
  waste: NestingRect[];
}

export interface NestingResult {
  sheets: NestingSheet[];
  unplaced: NestingPart[];
}

export interface Nester {
  nest(input: NestingInput): NestingResult;
}

export const nester: Nester = { nest: nestSheets };
