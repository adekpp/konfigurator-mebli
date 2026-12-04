import { buildAssemblyPlan } from '@/core/assembly/plan';
import type { Catalog } from '@/core/catalog/types';
import type { Body, FurnitureUnit, Project, Size, Tier } from '@/core/model/schema';
import { approxEq } from '@/core/numeric/tolerance';
import { buildOutputs } from '@/core/outputs';
import { validateBuild } from '@/core/validation/validate';
import { buildJoinery } from './joints/build';
import { buildDrawerInserts } from './layout/drawers';
import { attachRailSupports } from './layout/rail';
import { solveInterior } from './layout/solve';
import { buildBackPanels } from './parts/back';
import { buildCarcass } from './parts/carcass';
import { applyMaterialOverrides } from './parts/materialOverrides';
import { buildSlidingFront } from './parts/sliding';
import type {
  BuildGeometry,
  BuildResult,
  Diagnostic,
  HardwarePlacement,
  InteriorLayout,
  LinearPart,
  Panel,
  SlidingFrontLayout,
} from './types';

export type { BuildResult } from './types';

type BodyResult = BuildGeometry;

const EMPTY: BodyResult = { panels: [], hardware: [], linear: [], diagnostics: [], sliding: [], interiors: [] };

type Cache = WeakMap<Body, { readonly signature: string; readonly result: BodyResult }>;
const caches = new WeakMap<Catalog, Cache>();

function error(unit: FurnitureUnit, key: string, params: Diagnostic['params'] = {}): Diagnostic {
  return { ruleId: key, severity: 'error', key, params, targets: { nodes: [unit.id] } };
}

function fitsEnvelope(size: Size, extent: number): boolean {
  return 'flex' in size || approxEq(size.mm, extent);
}

function buildBody(unit: FurnitureUnit, body: Body, tier: Tier, project: Project, catalog: Catalog): BodyResult {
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
  const interior = solveInterior({
    prefix,
    unit,
    root: tier.interior,
    opening: carcass.opening,
    catalog,
    precision,
    frontClearance: doors?.layout?.frontClearance ?? 0,
    overlapCentres: doors?.layout?.overlapCentres ?? [],
  });
  const panels = [...carcass.panels];
  const diagnostics = [...(doors?.diagnostics ?? []), ...interior.diagnostics];
  if (backBoard) {
    const back = buildBackPanels({
      prefix,
      board: backBoard,
      width: dims.w,
      height: dims.h,
      baseHeight,
      service: project.cuttingService,
      partitionCentres: interior.partitionCentres,
    });
    if (back.ok) panels.push(...back.panels);
    else diagnostics.push(error(unit, `back.${back.reason}`));
  }
  panels.push(...interior.panels, ...(doors?.panels ?? []));
  const drawers = buildDrawerInserts({
    prefix,
    unit,
    tier,
    catalog,
    precision,
    nodes: interior.nodes,
    panels,
    front: doors?.layout,
  });
  panels.push(...drawers.panels);
  diagnostics.push(...drawers.diagnostics);
  const joinery = buildJoinery({
    unit,
    panels: applyMaterialOverrides(panels, unit, catalog, diagnostics),
    catalog,
    interiorRear: carcass.opening.zRear,
    interiorFront: carcass.opening.zFront - (doors?.layout?.frontClearance ?? 0),
  });
  const interiorHardware = attachRailSupports(interior.hardware, joinery.panels, catalog, diagnostics);
  return {
    panels: joinery.panels,
    diagnostics: [...diagnostics, ...joinery.diagnostics],
    sliding: doors?.layout ? [doors.layout] : [],
    hardware: [...(doors?.hardware ?? []), ...interiorHardware, ...joinery.hardware, ...drawers.hardware],
    linear: [...(doors?.linear ?? []), ...interior.linear],
    interiors: [
      {
        unitId: unit.id,
        tierId: tier.id,
        nodes: interior.nodes,
        dividers: interior.dividers,
        rails: interior.rails,
        drawers: drawers.drawers,
      },
    ],
  };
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
    unit.overrides,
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
  const interiors: InteriorLayout[] = [];
  for (const unit of project.units) {
    const result = buildUnit(unit, project, catalog, cache);
    panels.push(...result.panels);
    diagnostics.push(...result.diagnostics);
    hardware.push(...result.hardware);
    linear.push(...result.linear);
    sliding.push(...result.sliding);
    interiors.push(...result.interiors);
  }
  const result = { panels, hardware, linear, sliding, interiors, diagnostics };
  const geometry = { ...result, diagnostics: [...diagnostics, ...validateBuild({ project, catalog, result })] };
  const outputs = buildOutputs(project, catalog, geometry);
  return { ...geometry, ...outputs, assemblyPlan: buildAssemblyPlan(project, catalog, geometry, outputs.partLabels) };
}
