import type { Catalog } from '@/core/catalog/types';
import type { Precision } from '@/core/model/cuttingService';
import type { Body, FurnitureUnit, Project, Size, Tier } from '@/core/model/schema';
import { approxEq } from '@/core/numeric/tolerance';
import { solveSplitAxis } from './layout/axis';
import { buildBackPanels } from './parts/back';
import { buildCarcass } from './parts/carcass';
import { buildSlidingFront } from './parts/sliding';
import type {
  BuildResult,
  Diagnostic,
  HardwarePlacement,
  LinearPart,
  Opening,
  Panel,
  SlidingFrontLayout,
} from './types';

export type { BuildResult } from './types';

const EMPTY: BuildResult = { panels: [], hardware: [], linear: [], diagnostics: [], sliding: [] };

type Cache = WeakMap<Body, { readonly signature: string; readonly result: BuildResult }>;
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
  overlaps: readonly number[],
): number[] {
  const root = tier.interior;
  if (root.kind !== 'split' || root.axis !== 'x') return [];

  const dividers = [];
  for (const divider of root.dividers) {
    if (divider.kind === 'virtual') {
      dividers.push({ thickness: 0 });
      continue;
    }
    const board = catalog.board(divider.boardId ?? unit.materials.carcass);
    if (!board) return [];
    if (divider.anchor) {
      const overlap = overlaps[divider.anchor.index];
      if (overlap === undefined) return [];
      dividers.push({ thickness: board.tAct, center: overlap });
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

function buildBody(unit: FurnitureUnit, body: Body, tier: Tier, project: Project, catalog: Catalog): BuildResult {
  const { dims, construction, materials } = unit;
  const { precision } = project.cuttingService;
  const board = catalog.board(materials.carcass);
  const backKind = construction.back?.kind ?? 'nailed';
  const backBoard = backKind === 'nailed' ? catalog.board(materials.back) : undefined;
  const missing = !board ? materials.carcass : backKind === 'nailed' && !backBoard ? materials.back : undefined;
  if (!board || missing !== undefined) {
    return { ...EMPTY, diagnostics: [error(unit, 'catalog.missingBoard', { id: missing ?? materials.carcass })] };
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
  if (!carcass) return { ...EMPTY, diagnostics: [error(unit, 'carcass.dimensions')] };
  const front = unit.fronts.find(
    (candidate) => candidate.kind === 'sliding' && candidate.mount === 'inCarcass' && candidate.tierId === tier.id,
  );
  const doors =
    front?.kind === 'sliding'
      ? buildSlidingFront({ prefix, unit, front, tierId: tier.id, opening: carcass.opening, catalog, precision })
      : undefined;
  const panels = [...carcass.panels];
  const diagnostics = [...(doors?.diagnostics ?? [])];
  if (backBoard) {
    const back = buildBackPanels({
      prefix,
      board: backBoard,
      width: dims.w,
      height: dims.h,
      baseHeight,
      service: project.cuttingService,
      partitionCentres: partitionCentres(
        unit,
        tier,
        carcass.opening,
        catalog,
        precision,
        doors?.layout?.overlapCentres ?? [],
      ),
    });
    if (back.ok) panels.push(...back.panels);
    else diagnostics.push(error(unit, `back.${back.reason}`));
  }
  panels.push(...(doors?.panels ?? []));
  return {
    panels,
    diagnostics,
    sliding: doors?.layout ? [doors.layout] : [],
    hardware: doors?.hardware ?? [],
    linear: doors?.linear ?? [],
  };
}

function buildUnit(unit: FurnitureUnit, project: Project, catalog: Catalog, cache: Cache): BuildResult {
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
    return { ...EMPTY, diagnostics: [error(unit, 'carcass.unsupported')] };
  }
  if (!fitsEnvelope(body.width, unit.dims.w) || !fitsEnvelope(tier.height, unit.dims.h)) {
    return { ...EMPTY, diagnostics: [error(unit, 'carcass.envelope')] };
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
  const hardware: HardwarePlacement[] = [];
  const linear: LinearPart[] = [];
  const sliding: SlidingFrontLayout[] = [];
  for (const unit of project.units) {
    const result = buildUnit(unit, project, catalog, cache);
    panels.push(...result.panels);
    diagnostics.push(...result.diagnostics);
    hardware.push(...result.hardware);
    linear.push(...result.linear);
    sliding.push(...result.sliding);
  }
  return { panels, hardware, linear, sliding, diagnostics };
}
