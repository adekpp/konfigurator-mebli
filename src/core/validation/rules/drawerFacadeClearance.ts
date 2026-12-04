import type { Diagnostic } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { EPS } from '@/core/numeric/tolerance';
import { diagnostic, type Rule } from '../rule';

/** Fizyczne fronty z sąsiednich komór i modułów tej samej bryły mogą na siebie zachodzić po otwarciu. */
export const drawerFacadeClearance: Rule = ({ result }) => {
  const facades = new Map(
    result.panels.filter((p) => p.role === 'drawerFacade').map((p) => [p.key, panelWorldBox(p.placement, p)]),
  );
  if (facades.size < 2) return [];
  const problems: Diagnostic[] = [];
  for (const unitId of new Set(result.interiors.map((i) => i.unitId))) {
    const faces = result.interiors
      .filter((i) => i.unitId === unitId)
      .flatMap((i) =>
        i.drawers.flatMap((d) => {
          const key = d.facade?.key;
          const b = key && facades.get(key);
          return key && b ? [{ key, b, cell: d.cellId, reach: b.max.z + d.nl }] : [];
        }),
      )
      .sort((a, b) => a.b.min.x - b.b.min.x);
    for (const [i, a] of faces.entries()) {
      for (let j = i + 1; j < faces.length; j++) {
        const b = faces[j];
        if (!b || b.b.min.x > a.b.max.x + EPS) break;
        const dy = Math.min(a.b.max.y, b.b.max.y) - Math.max(a.b.min.y, b.b.min.y);
        const dx = Math.min(a.b.max.x, b.b.max.x) - Math.max(a.b.min.x, b.b.min.x);
        if (dy < -EPS || (dy <= EPS && dx <= EPS) || a.b.min.z > b.reach + EPS || b.b.min.z > a.reach + EPS) continue;
        problems.push(
          diagnostic(
            'drawer.facadeCollision',
            'error',
            {},
            { parts: [a.key, b.key], nodes: [...new Set([a.cell, b.cell])] },
          ),
        );
      }
    }
  }
  return problems;
};
