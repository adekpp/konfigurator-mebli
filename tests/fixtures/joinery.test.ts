import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { canDrill } from '@/core/engine/joints/holes';
import { decodeProjectJson } from '@/core/model/file';

describe('łączenie i obróbka korpusów R1', () => {
  // docs/fixtures/R1a.md i docs/fixtures/R1b.md, §7 i §8, oraz zgłoszenia #56 i #57.
  it.each([
    ['R1a-szafa-przesuwna-2s', 40, 36, 103],
    ['R1b-szafa-przesuwna-3s', 56, 48, 167],
  ])('assumption: %s ma oczekiwane złącza, zaślepki, podpórki i gwoździe', (file, screws, caps, nails) => {
    const raw = readFileSync(new URL(`../../fixtures/projects/${file}.json`, import.meta.url), 'utf8');
    const decoded = decodeProjectJson(raw);
    if (!decoded.ok) throw new Error(`Błędny wzorzec ${file}`);
    const result = build(decoded.project, defaultCatalog);
    expect(result.diagnostics.filter(({ severity }) => severity === 'error')).toEqual([]);
    const qty = (id: string) => result.hardware.filter(({ itemId }) => itemId === id).length;
    expect(qty('wkret-konfirmat-7x50')).toBe(screws);
    expect(qty('zaslepka-konfirmatu-biala')).toBe(caps);
    expect(qty('gwozdz-1.2x16')).toBe(nails);
    expect(qty('podporka-polki-d5')).toBe(16);
    expect(qty('katownik-meblowy')).toBe(2);
    for (const panel of result.panels) {
      for (const [index, hole] of panel.machining.entries()) {
        expect(canDrill(panel, hole, panel.machining.slice(0, index)), panel.key).toBe(true);
      }
    }

    const band = decoded.project.units[0]?.materials.edgeThin;
    expect(result.panels.find(({ role }) => role === 'sideLeft')?.edges).toEqual({ D1: band, S1: band });
    expect(result.panels.find(({ role }) => role === 'sideRight')?.edges).toEqual({ D1: band, S2: band });
    expect(result.panels.find(({ role }) => role === 'slidingFilling')?.edges).toEqual({});
  });
});
