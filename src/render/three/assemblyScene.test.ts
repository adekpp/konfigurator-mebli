import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { presets } from '@/state/presets';
import { assemblyBoxes, visibleParts } from './assemblyScene';

it.each(['r1a', 'r1b'] as const)('zachowuje fizyczną kolejność montażu części w ilustracjach %s', (preset) => {
  const design = build(presets[preset], defaultCatalog);
  const boxes = assemblyBoxes(design, defaultCatalog);
  const drawable = new Set(boxes.map((box) => box.partKey));
  for (const part of [...design.panels, ...design.linear]) expect(drawable.has(part.key)).toBe(true);
  const tracks = boxes.filter((box) => /\/T[GD]$/.test(box.partKey)).map((box) => box.partKey);
  const leaves = design.sliding.flatMap((front) => front.leaves.flatMap((leaf) => leaf.fillingKey ?? []));
  const fitted = new Set<string>();
  const hung: string[] = [];
  for (const step of design.assemblyPlan.steps) {
    const { visible, fresh } = visibleParts(step, fitted);
    if (['P4', 'P5', 'P6', 'P7', 'P8'].includes(step.phase)) {
      for (const key of [...leaves, ...tracks]) expect(visible.has(key)).toBe(false);
    }
    if (step.action === 'hang') {
      expect(tracks.every((key) => fitted.has(key))).toBe(true);
      const current = leaves.filter((key) => fresh.has(key));
      expect(current).toHaveLength(1);
      hung.push(...current);
      expect(leaves.filter((key) => visible.has(key)).sort()).toEqual([...hung].sort());
    }
  }
  expect(hung).toHaveLength(leaves.length);
  for (const key of drawable) expect(fitted.has(key)).toBe(true);
});
