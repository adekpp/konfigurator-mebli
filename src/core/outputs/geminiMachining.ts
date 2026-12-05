import type { SlidingFrontLayout } from '@/core/engine/types';

type GeminiMachining = 'legacy' | 'focusII';

/** Instrukcja Sevroll Factor/Focus II, s. 1. Odniesienie do surowych krawędzi płyty. */
export const FOCUS_II_POCKET = {
  axisFromSide: 48,
  width: 40,
  depth: 11,
  arcCentreAboveBottom: 12,
  hole: { diameter: 10, depth: 5, centreAboveBottom: 45 },
} as const;

export const FOCUS_II_WORKSHOP_NOTE =
  'W płycie Focus II C przygotuj dwa gniazda wózków WD18C HI-TEC, po jednym przy każdym dolnym narożniku od tyłu (lico A). Gniazda i otwory w tym miejscu wykonaj według instrukcji Sevroll z użyciem szablonu 20191.';

export function geminiMachining(systemId: string): GeminiMachining | undefined {
  if (systemId === 'sevroll-gemini-18-focus-ii') return 'focusII';
  if (systemId === 'sevroll-gemini-18' || systemId === 'sevroll-gemini-18-oaza') return 'legacy';
  return undefined;
}

export function geminiMachiningByPanel(sliding: readonly SlidingFrontLayout[]): ReadonlyMap<string, GeminiMachining> {
  const parts = new Map<string, GeminiMachining>();
  for (const front of sliding) {
    const machining = geminiMachining(front.systemId);
    if (!machining) continue;
    for (const leaf of front.leaves) {
      for (const filling of leaf.fillings) {
        if (filling.kind === 'board') parts.set(filling.key, machining);
      }
    }
  }
  return parts;
}
