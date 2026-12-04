import type { Catalog } from '@/core/catalog/types';
import type { Precision } from '@/core/model/cuttingService';
import type { Body, FurnitureUnit, Project, Size, Tier } from '@/core/model/schema';
import { approxEq } from '@/core/numeric/tolerance';
import { solveSplitAxis } from './layout/axis';
import { buildBackPanels } from './parts/back';
import { buildCarcass, type Opening } from './parts/carcass';
import type { BuildResult, Diagnostic, Panel } from './types';

export type { BuildResult } from './types';

interface BodyResult {
  readonly panels: readonly Panel[];
  readonly diagnostics: readonly Diagnostic[];
}

type Cache = WeakMap<Body, { readonly signature: string; readonly result: BodyResult }>;
const caches = new WeakMap<Catalog, Cache>();

function error(unit: FurnitureUnit, key: string, params: Diagnostic['params'] = {}): Diagnostic {
  return { ruleId: key, severity: 'error', key, params, targets: { nodes: [unit.id] } };
}

function fitsEnvelope(size: Size, extent: number): boolean {
  return 'flex' in size || approxEq(size.mm, extent);
}

function partitionCentres(
  unit: FurnitureUnit,
  tier: Tier,
  opening: Opening,
  catalog: Catalog,
  precision: Precision,
): number[] {
  const root = tier.interior;
  if (root.kind !== 'split' || root.axis !== 'x') return [];

  const front = unit.fronts.find((candidate) => candidate.kind === 'sliding' && candidate.tierId === tier.id);
  const s = opening.x1 - opening.x0;
  const overlaps =
    front?.kind === 'sliding'
      ? catalog.deriveSlidingSystem(front.systemId, {
          s,
          h: opening.y1 - opening.y0,
          n: front.leafCount === 'auto' ? Math.max(2, Math.ceil(s / 1000)) : front.leafCount,
          softClose: front.softClose,
          precision,
        })?.overlapCentres
      : undefined;
  const dividers = [];
  for (const divider of root.dividers) {
    if (divider.kind === 'virtual') {
      dividers.push({ thickness: 0 });
      continue;
    }
    const board = catalog.board(divider.boardId ?? unit.materials.carcass);
    if (!board) return [];
    if (divider.anchor) {
      const overlap = overlaps?.[divider.anchor.index];
      if (overlap === undefined) return [];
      dividers.push({ thickness: board.tAct, center: opening.x0 + overlap });
    } else {
      dividers.push({ thickness: board.tAct });
    }
  }

  const solution = solveSplitAxis({
    start: opening.x0,
    end: opening.x1,
    sizes: root.sizes,
    dividers,
    precision,
  });
  if (!solution.ok) return [];
  return solution.dividers.flatMap((span) => {
    // Plecy muszą zachodzić na materiał po obu stronach szczeliny.
    return span.end - span.start >= 2 + 2 * precision ? [(span.start + span.end) / 2] : [];
  });
}

function buildBody(unit: FurnitureUnit, body: Body, tier: Tier, project: Project, catalog: Catalog): BodyResult {
  const { dims, construction, materials } = unit;
  const { precision } = project.cuttingService;
  const board = catalog.board(materials.carcass);
  const backKind = construction.back?.kind ?? 'nailed';
  const backBoard = backKind === 'nailed' ? catalog.board(materials.back) : undefined;
  const missing = !board ? materials.carcass : backKind === 'nailed' && !backBoard ? materials.back : undefined;
  if (!board || missing !== undefined) {
    return { panels: [], diagnostics: [error(unit, 'catalog.missingBoard', { id: missing ?? materials.carcass })] };
  }

  const prefix = `${unit.id}/${body.id}.${tier.id}`;
  const baseHeight = construction.base?.kind === 'none' ? 0 : (construction.base?.h ?? 100);
  const carcass = buildCarcass({
    prefix,
    dims,
    board,
    backThickness: backBoard?.tAct ?? 0,
    baseHeight,
    baseSetback: construction.base?.setback ?? 0,
    precision,
  });
  if (!carcass) return { panels: [], diagnostics: [error(unit, 'carcass.dimensions')] };
  if (!backBoard) return { panels: carcass.panels, diagnostics: [] };

  const back = buildBackPanels({
    prefix,
    board: backBoard,
    width: dims.w,
    height: dims.h,
    baseHeight,
    service: project.cuttingService,
    partitionCentres: partitionCentres(unit, tier, carcass.opening, catalog, precision),
  });
  if (!back.ok) return { panels: carcass.panels, diagnostics: [error(unit, `back.${back.reason}`)] };
  return { panels: [...carcass.panels, ...back.panels], diagnostics: [] };
}

function buildUnit(unit: FurnitureUnit, project: Project, catalog: Catalog, cache: Cache): BodyResult {
  const [body] = unit.bodies;
  const tier = body?.tiers[0];
  if (
    unit.type !== 'wardrobe' ||
    !body ||
    unit.bodies.length !== 1 ||
    !tier ||
    body.tiers.length !== 1 ||
    unit.construction.top === 'over' ||
    unit.construction.bottom === 'over' ||
    unit.construction.back?.kind === 'groove' ||
    unit.construction.base?.kind === 'legs'
  ) {
    return { panels: [], diagnostics: [error(unit, 'carcass.unsupported')] };
  }
  if (!fitsEnvelope(body.width, unit.dims.w) || !fitsEnvelope(tier.height, unit.dims.h)) {
    return { panels: [], diagnostics: [error(unit, 'carcass.envelope')] };
  }

  const { precision, trim, sheet } = project.cuttingService;
  const signature = JSON.stringify([
    unit.id,
    unit.dims,
    unit.construction,
    unit.materials,
    body,
    unit.fronts,
    precision,
    trim,
    sheet,
  ]);
  const existing = cache.get(body);
  if (existing?.signature === signature) return existing.result;
  const result = buildBody(unit, body, tier, project, catalog);
  cache.set(body, { signature, result });
  return result;
}

/** Liczy wynik na podstawie zaakceptowanego modelu projektu i wstrzykniętego katalogu. */
export function build(project: Project, catalog: Catalog): BuildResult {
  let cache = caches.get(catalog);
  if (!cache) {
    cache = new WeakMap();
    caches.set(catalog, cache);
  }

  const panels: Panel[] = [];
  const diagnostics: Diagnostic[] = [];
  for (const unit of project.units) {
    const result = buildUnit(unit, project, catalog, cache);
    panels.push(...result.panels);
    diagnostics.push(...result.diagnostics);
  }
  return { panels, hardware: [], linear: [], diagnostics };
}
