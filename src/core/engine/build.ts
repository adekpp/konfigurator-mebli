import { buildAssemblyPlan } from '@/core/assembly/plan';
import type { Catalog } from '@/core/catalog/types';
import { boxSize } from '@/core/geometry/vec';
import type { FurnitureUnit, Project, Tier } from '@/core/model/schema';
import { iterateNodes } from '@/core/model/traverse';
import { buildOutputs } from '@/core/outputs';
import { validateBuild } from '@/core/validation/validate';
import { buildJoinery } from './joints/build';
import { visibleModuleCaps } from './joints/moduleCaps';
import { joinModules } from './joints/moduleConnectors';
import { buildAccessories } from './layout/accessories';
import { buildDrawerInserts } from './layout/drawers';
import { prepareHinged } from './layout/hingeGeometry';
import { solveModules } from './layout/modules';
import { attachRailSupports } from './layout/rail';
import { solveInterior } from './layout/solve';
import { buildBackPanels } from './parts/back';
import { buildCarcass } from './parts/carcass';
import { buildFurnitureLegs } from './parts/furnitureLegs';
import { DEFAULT_BACK_GROOVE, groovedBack, grooveFits } from './parts/groovedBack';
import { placeHinges } from './parts/hingedLeaf';
import { applyMaterialOverrides } from './parts/materialOverrides';
import { buildSlidingFront } from './parts/sliding';
import type {
  BuildGeometry,
  BuildResult,
  CarcassModule,
  Diagnostic,
  HardwarePlacement,
  InteriorLayout,
  LinearPart,
  Panel,
  SlidingFrontLayout,
} from './types';

export type { BuildResult } from './types';

type ModuleResult = Omit<BuildGeometry, 'modules'>;

const EMPTY: ModuleResult = { panels: [], hardware: [], linear: [], diagnostics: [], sliding: [], interiors: [] };

type Cache = WeakMap<Tier, { readonly signature: string; readonly result: ModuleResult }>;
const caches = new WeakMap<Catalog, Cache>();

function error(nodeId: string, key: string, params: Diagnostic['params'] = {}): Diagnostic {
  return { ruleId: key, severity: 'error', key, params, targets: { nodes: [nodeId] } };
}

function buildModule(
  unit: FurnitureUnit,
  module: CarcassModule,
  tier: Tier,
  topOfColumn: boolean,
  project: Project,
  catalog: Catalog,
): ModuleResult {
  const { construction, materials } = unit;
  const { x: w, y: h, z: d } = boxSize(module.bounds);
  const target = unit.bodies.length === 1 && unit.bodies[0]?.tiers.length === 1 ? unit.id : tier.id;
  const { precision } = project.cuttingService;
  const board = catalog.board(materials.carcass);
  const backKind = construction.back?.kind ?? 'nailed';
  const backBoard = backKind !== 'none' ? catalog.board(materials.back) : undefined;
  const missing = !board ? materials.carcass : backKind !== 'none' && !backBoard ? materials.back : undefined;
  if (!board || missing !== undefined) {
    return { ...EMPTY, diagnostics: [error(target, 'catalog.missingBoard', { id: missing ?? materials.carcass })] };
  }

  const applied = [...iterateNodes(tier.interior)].some(
    (n) => n.kind === 'cell' && n.insert?.kind === 'drawers' && n.insert.placement === 'external',
  );
  const face = applied ? catalog.board(materials.fronts ?? materials.carcass) : undefined;
  if (applied && !face)
    return {
      ...EMPTY,
      diagnostics: [error(target, 'catalog.missingBoard', { id: materials.fronts ?? materials.carcass })],
    };
  const base = construction.base;
  const onLegs = module.tierIndex === 0 && base?.kind === 'legs';
  const foot = onLegs ? catalog.item(base?.legSystemId ?? 'gtv-bd867-100') : undefined;
  if (onLegs && foot?.kind !== 'furnitureLeg') return { ...EMPTY, diagnostics: [error(target, 'leg.system')] };
  const leg = foot?.kind === 'furnitureLeg' ? foot : undefined;
  const legHeight = leg ? (base?.h ?? leg.minHeight) : 0;
  if (leg && (legHeight < leg.minHeight || legHeight > leg.maxHeight))
    return { ...EMPTY, diagnostics: [error(target, 'leg.height', { min: leg.minHeight, max: leg.maxHeight })] };
  const dims = { w, h: h - legHeight, d: d - (face?.tAct ?? 0) };
  const origin = { ...module.bounds.min, y: module.bounds.min.y + legHeight };
  const prefix = module.partPrefix;
  const baseHeight =
    !onLegs && module.tierIndex === 0 && construction.base?.kind !== 'none' ? (construction.base?.h ?? 100) : 0;
  const groove = backKind === 'groove' ? (construction.back?.groove ?? DEFAULT_BACK_GROOVE) : undefined;
  if (groove && backBoard && !grooveFits(groove, backBoard.tAct, board.tAct, dims.d)) {
    return { ...EMPTY, diagnostics: [error(target, 'back.grooveFit')] };
  }
  const carcass = buildCarcass({
    prefix,
    origin,
    dims,
    board,
    backThickness: backKind === 'nailed' ? (backBoard?.tAct ?? 0) : 0,
    baseHeight,
    ...(groove && { rearPlinthInset: groove.inset + groove.w }),
    baseSetback: construction.base?.setback ?? 0,
    precision,
  });
  if (!carcass) return { ...EMPTY, diagnostics: [error(target, 'carcass.dimensions')] };
  const front = unit.fronts.find(
    (candidate) => candidate.kind === 'sliding' && candidate.mount === 'inCarcass' && candidate.tierId === tier.id,
  );
  const doors =
    front?.kind === 'sliding'
      ? buildSlidingFront({ prefix, unit, front, tierId: tier.id, opening: carcass.opening, catalog, precision })
      : undefined;
  const interiorOpening = groove
    ? { ...carcass.opening, zRear: carcass.opening.zRear + groove.inset + groove.w }
    : carcass.opening;
  const interior = solveInterior({
    prefix,
    unit,
    root: tier.interior,
    opening: interiorOpening,
    catalog,
    precision,
    frontClearance: doors?.layout?.frontClearance ?? 0,
    overlapCentres: doors?.layout?.overlapCentres ?? [],
  });
  let panels = [...carcass.panels];
  let interiorPanels = interior.panels;
  const diagnostics = [...(doors?.diagnostics ?? []), ...interior.diagnostics];
  if (groove && backBoard) {
    const fitted = groovedBack({
      prefix,
      opening: carcass.opening,
      board: backBoard,
      carcass: panels,
      interior: interiorPanels,
      groove,
      service: project.cuttingService,
    });
    if (fitted.ok) {
      panels = [...fitted.carcass, ...fitted.backs];
      interiorPanels = fitted.interior;
    } else diagnostics.push(error(target, `back.${fitted.reason}`));
  } else if (backBoard) {
    const back = buildBackPanels({
      prefix,
      board: backBoard,
      origin,
      width: dims.w,
      height: dims.h,
      baseHeight,
      service: project.cuttingService,
      partitionCentres: interior.partitionCentres.map((centre) => centre - origin.x),
    });
    if (back.ok) panels.push(...back.panels);
    else diagnostics.push(error(target, `back.${back.reason}`));
  }
  panels.push(...interiorPanels, ...(doors?.panels ?? []));
  const hinged = prepareHinged(
    unit,
    interior.nodes,
    panels,
    carcass.opening,
    prefix,
    catalog,
    project.cuttingService,
    Boolean(front),
  );
  const drawers = buildDrawerInserts({
    prefix,
    unit,
    tier,
    catalog,
    precision,
    nodes: interior.nodes,
    panels,
    front: doors?.layout,
    hinged: hinged.drafts,
    ...(module.tierIndex > 0 && { stackedFloorY: carcass.opening.y0 }),
  });
  const bottom = panels.find((p) => p.role === 'bottom');
  const feet = leg && bottom ? buildFurnitureLegs(bottom, panels, leg, legHeight) : undefined;
  if (leg) {
    if (!feet) diagnostics.push(error(target, 'leg.space'));
    else
      diagnostics.push({
        ruleId: 'leg.load',
        key: 'leg.load',
        severity: 'warning',
        params: { name: leg.name },
        targets: { nodes: [target] },
      });
  }
  panels.push(...drawers.panels);
  panels = panels.map((panel) => {
    const holes = [...(drawers.marks.get(panel.key) ?? []), ...(bottom?.key === panel.key && feet ? feet.holes : [])];
    return holes.length ? { ...panel, machining: [...panel.machining, ...holes] } : panel;
  });
  const mounted = placeHinges(
    hinged.drafts,
    panels,
    unit,
    catalog,
    project.cuttingService.services.cups ? 'service' : 'diy',
    interior.rails,
  );
  diagnostics.push(...hinged.diagnostics, ...mounted.diagnostics);
  panels.push(...mounted.parts);
  diagnostics.push(...drawers.diagnostics);
  const accessories = buildAccessories({
    prefix,
    unit,
    tier,
    catalog,
    nodes: interior.nodes,
    panels,
    front: doors?.layout,
    module: module.bounds,
  });
  diagnostics.push(...accessories.diagnostics);
  const joinery = buildJoinery({
    unit,
    topOfColumn,
    panels: applyMaterialOverrides(
      panels.map((panel) => {
        const extra = mounted.hosts.get(panel.key);
        return extra ? { ...panel, machining: [...panel.machining, ...extra] } : panel;
      }),
      unit,
      catalog,
      diagnostics,
    ),
    catalog,
    interiorRear: interiorOpening.zRear,
    interiorFront: carcass.opening.zFront - (doors?.layout?.frontClearance ?? 0),
  });
  const interiorHardware = attachRailSupports(interior.hardware, joinery.panels, catalog, diagnostics);
  return {
    panels: joinery.panels,
    diagnostics: [...diagnostics, ...joinery.diagnostics],
    sliding: doors?.layout ? [doors.layout] : [],
    hardware: [
      ...(doors?.hardware ?? []),
      ...interiorHardware,
      ...joinery.hardware,
      ...drawers.hardware,
      ...mounted.hardware,
      ...(feet?.hardware ?? []),
      ...accessories.hardware,
    ],
    linear: [...(doors?.linear ?? []), ...interior.linear, ...drawers.linear],
    interiors: [
      {
        unitId: unit.id,
        tierId: tier.id,
        nodes: interior.nodes,
        dividers: interior.dividers,
        rails: interior.rails,
        drawers: drawers.drawers,
        ...(mounted.leaves.length && { hinged: mounted.leaves }),
        ...(feet && { legs: feet.legs }),
        ...(accessories.accessories.length && { accessories: accessories.accessories }),
      },
    ],
  };
}

function cachedModule(
  unit: FurnitureUnit,
  module: CarcassModule,
  tier: Tier,
  topOfColumn: boolean,
  project: Project,
  catalog: Catalog,
  cache: Cache,
): ModuleResult {
  const { precision, trim, sheet } = project.cuttingService;
  const signature = JSON.stringify([
    module,
    topOfColumn,
    unit.bodies.length === 1 && unit.bodies[0]?.tiers.length === 1,
    unit.construction,
    unit.materials,
    tier,
    unit.fronts.filter((front) => front.kind !== 'sliding' || front.tierId === undefined || front.tierId === tier.id),
    Object.entries(unit.overrides ?? {}).filter(([key]) => key.startsWith(`${module.partPrefix}/`)),
    precision,
    trim,
    sheet,
    project.cuttingService.services,
  ]);
  const existing = cache.get(tier);
  if (existing?.signature === signature) return existing.result;
  const result = buildModule(unit, module, tier, topOfColumn, project, catalog);
  cache.set(tier, { signature, result });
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
  const modules: CarcassModule[] = [];
  const diagnostics: Diagnostic[] = [];
  const hardware: HardwarePlacement[] = [];
  const linear: LinearPart[] = [];
  const sliding: SlidingFrontLayout[] = [];
  const interiors: InteriorLayout[] = [];
  for (const unit of project.units) {
    if (unit.type === 'builtIn' || unit.construction.top === 'over' || unit.construction.bottom === 'over') {
      diagnostics.push(error(unit.id, 'carcass.unsupported'));
      continue;
    }
    const solved = solveModules(unit, project.cuttingService.precision);
    diagnostics.push(...solved.diagnostics);
    for (const module of solved.modules) {
      const body = unit.bodies[module.bodyIndex];
      const tier = body?.tiers[module.tierIndex];
      if (!tier || !body) continue;
      modules.push(module);
      const result = cachedModule(
        unit,
        module,
        tier,
        module.tierIndex === body.tiers.length - 1,
        project,
        catalog,
        cache,
      );
      panels.push(...result.panels);
      diagnostics.push(...result.diagnostics);
      hardware.push(...result.hardware);
      linear.push(...result.linear);
      sliding.push(...result.sliding);
      interiors.push(...result.interiors);
    }
  }
  const exposed = visibleModuleCaps(modules, panels, hardware);
  const coupled = joinModules(modules, panels, catalog, interiors);
  diagnostics.push(...coupled.diagnostics);
  const result = {
    modules,
    panels: coupled.panels,
    hardware: [...exposed, ...coupled.hardware],
    linear,
    sliding,
    interiors,
    diagnostics,
  };
  const geometry = { ...result, diagnostics: [...diagnostics, ...validateBuild({ project, catalog, result })] };
  const outputs = buildOutputs(project, catalog, geometry);
  return { ...geometry, ...outputs, assemblyPlan: buildAssemblyPlan(project, catalog, geometry, outputs.partLabels) };
}
