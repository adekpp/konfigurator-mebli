import { buildAssemblyPlan } from '@/core/assembly/plan';
import type { Catalog } from '@/core/catalog/types';
import { boxSize } from '@/core/geometry/vec';
import type { FurnitureUnit, Project, SlidingFront, Tier } from '@/core/model/schema';
import { hasRearSlidingFront, iterateNodes } from '@/core/model/traverse';
import { EPS } from '@/core/numeric/tolerance';
import { buildOutputs } from '@/core/outputs';
import { validateBuild } from '@/core/validation/validate';
import { buildJoinery } from './joints/build';
import { visibleModuleCaps } from './joints/moduleCaps';
import { joinModules } from './joints/moduleConnectors';
import { placeNicheScrews } from './joints/nicheScrews';
import { buildAccessories } from './layout/accessories';
import { buildDrawerInserts } from './layout/drawers';
import { prepareHinged } from './layout/hingeGeometry';
import { solveModules } from './layout/modules';
import { type NicheLayout, solveNiche } from './layout/niche';
import { attachRailSupports } from './layout/rail';
import { solveInterior } from './layout/solve';
import { buildBackPanels } from './parts/back';
import { buildCarcass } from './parts/carcass';
import { buildFurnitureLegs } from './parts/furnitureLegs';
import { DEFAULT_BACK_GROOVE, groovedBack, grooveFits } from './parts/groovedBack';
import { placeHinges } from './parts/hingedLeaf';
import { applyMaterialOverrides } from './parts/materialOverrides';
import { buildNicheTrim, nicheCollisions } from './parts/nicheTrim';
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
  sharedFront?: SlidingFrontLayout,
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

  const externalDrawerCells = [...iterateNodes(tier.interior)].flatMap((node) =>
    node.kind === 'cell' && node.insert?.kind === 'drawers' && node.insert.placement === 'external' ? [node.id] : [],
  );
  const face = externalDrawerCells.length ? catalog.board(materials.fronts ?? materials.carcass) : undefined;
  if (externalDrawerCells.length && !face)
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
    ...(construction.top === 'over' && { topOver: { frontExtension: face?.tAct ?? 0 } }),
  });
  if (!carcass) return { ...EMPTY, diagnostics: [error(target, 'carcass.dimensions')] };
  const slidingFronts = unit.fronts.filter(
    (candidate): candidate is SlidingFront =>
      candidate.kind === 'sliding' && candidate.mount === 'inCarcass' && candidate.tierId === tier.id,
  );
  const front = slidingFronts.find((candidate) => candidate.side !== 'rear');
  const rear = slidingFronts.find((candidate) => candidate.side === 'rear');
  const rearAllowed = backKind === 'none' && unit.type === 'wardrobe';
  const buildDoors = (door: SlidingFront | undefined) =>
    door
      ? buildSlidingFront({ prefix, unit, front: door, tierId: tier.id, opening: carcass.opening, catalog, precision })
      : undefined;
  const doors = buildDoors(front);
  const rearDoors = buildDoors(rearAllowed ? rear : undefined);
  const doorSets = [doors, rearDoors].filter((set) => set !== undefined);
  const rearClearance = rearDoors?.layout?.frontClearance ?? 0;
  const frontClearance = doors?.layout?.frontClearance ?? 0;
  const interiorOpening = {
    ...carcass.opening,
    zRear: carcass.opening.zRear + (groove ? groove.inset + groove.w : rearClearance),
  };
  const depth = carcass.opening.zFront - carcass.opening.zRear;
  const tracksTooDeep = rearClearance > 0 && frontClearance > 0 && depth <= rearClearance + frontClearance + EPS;
  const interior = solveInterior({
    prefix,
    unit,
    root: tier.interior,
    opening: interiorOpening,
    catalog,
    precision,
    frontClearance,
    overlapCentres:
      (doors?.layout ?? sharedFront ?? rearDoors?.layout)?.overlapCentres.filter(
        (x) => x > carcass.opening.x0 && x < carcass.opening.x1,
      ) ?? [],
  });
  let panels = [...carcass.panels];
  let interiorPanels = interior.panels;
  const diagnostics = [
    ...doorSets.flatMap((set) => set.diagnostics),
    ...(rear && !rearAllowed ? [error(rear.id, 'sliding.rearRequiresOpenWardrobe')] : []),
    ...(tracksTooDeep
      ? [error(target, 'sliding.twoSidedDepth', { depth, front: frontClearance, rear: rearClearance })]
      : interior.diagnostics),
  ];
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
  panels.push(...interiorPanels, ...doorSets.flatMap((set) => set.panels));
  const hinged = prepareHinged(
    unit,
    interior.nodes,
    panels,
    carcass.opening,
    prefix,
    catalog,
    project.cuttingService,
    Boolean(front),
    construction.top === 'over' ? externalDrawerCells : [],
  );
  const drawers = buildDrawerInserts({
    prefix,
    unit,
    tier,
    catalog,
    precision,
    nodes: interior.nodes,
    panels,
    front: doors?.layout ?? sharedFront,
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
    front: doors?.layout ?? sharedFront,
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
    interiorFront: carcass.opening.zFront - frontClearance,
    rearVisible: Boolean(rearDoors),
  });
  const interiorHardware = attachRailSupports(interior.hardware, interior.rails, joinery.panels, catalog, diagnostics);
  return {
    panels: joinery.panels,
    diagnostics: [...diagnostics, ...joinery.diagnostics],
    sliding: doorSets.flatMap((set) => set.layout ?? []),
    hardware: [
      ...doorSets.flatMap((set) => set.hardware),
      ...interiorHardware,
      ...joinery.hardware,
      ...drawers.hardware,
      ...mounted.hardware,
      ...(feet?.hardware ?? []),
      ...accessories.hardware,
    ],
    linear: [...doorSets.flatMap((set) => set.linear), ...interior.linear, ...drawers.linear],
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
  sharedFront?: SlidingFrontLayout,
): ModuleResult {
  const { precision, trim, sheet } = project.cuttingService;
  const signature = JSON.stringify([
    module,
    topOfColumn,
    unit.type,
    hasRearSlidingFront(unit),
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
    sharedFront && [sharedFront.opening, sharedFront.leaves.map((l) => [l.x0, l.x1, l.channel])],
  ]);
  const existing = cache.get(tier);
  if (existing?.signature === signature) return existing.result;
  const result = buildModule(unit, module, tier, topOfColumn, project, catalog, sharedFront);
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
  const niches: NicheLayout[] = [];
  const units: FurnitureUnit[] = [];
  for (const source of project.units) {
    let unit = source;
    let niche: NicheLayout | undefined;
    let sharedFront: SlidingFrontLayout | undefined;
    if (unit.type === 'builtIn' && unit.niche) {
      const front = unit.fronts.find((f) => f.kind === 'sliding' && f.mount === 'niche' && f.side !== 'rear');
      if (unit.fronts.length > (front ? 1 : 0)) {
        diagnostics.push(error(unit.id, 'niche.singleFront'));
        units.push(unit);
        continue;
      }
      const field = unit.niche;
      niche = solveNiche(unit.id, field, 0);
      if (front?.kind === 'sliding') {
        const doors = buildSlidingFront({
          prefix: `${unit.id}/niche`,
          unit,
          front,
          tierId: unit.id,
          opening: niche.opening,
          catalog,
          precision: project.cuttingService.precision,
        });
        diagnostics.push(...doors.diagnostics);
        if (doors.layout) {
          sharedFront = { ...doors.layout, nicheMount: niche.topTrack };
          niche = solveNiche(unit.id, field, sharedFront.frontClearance);
          panels.push(...applyMaterialOverrides(doors.panels, unit, catalog, diagnostics));
          linear.push(...doors.linear);
          sliding.push(sharedFront);
          hardware.push(
            ...doors.hardware.map((f) => {
              if (f.assembly.action !== 'track') return f;
              const top = f.assembly.parts[0]?.endsWith('/TG');
              if (top && niche?.topTrack === 'header') return f;
              const specification = top ? field.ceilingFixing : field.floorFixing;
              return {
                ...f,
                itemId: top ? 'mocowanie-toru-sufit' : 'mocowanie-toru-posadzka',
                siteSpecification: `${unit.code}: ${specification || 'Brak doboru mocowania do zmierzonego podłoża'}`,
              };
            }),
          );
        }
      }
      unit = { ...unit, dims: niche.dims };
      niches.push(niche);
    }
    units.push(unit);
    if ((unit.type === 'builtIn' && !niche) || unit.construction.bottom === 'over') {
      diagnostics.push(error(unit.id, 'carcass.unsupported'));
      continue;
    }
    if (
      niche &&
      (unit.dims.w < 100 ||
        unit.dims.h < 100 ||
        unit.dims.d < 100 ||
        niche.topMax > 3500 ||
        unit.dims.w > 12000 ||
        unit.dims.d > 1500)
    ) {
      diagnostics.push(error(unit.id, 'niche.fit'));
      continue;
    }
    const solved = solveModules(unit, project.cuttingService.precision, niche?.carcassX);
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
        sharedFront,
      );
      panels.push(...result.panels);
      diagnostics.push(...result.diagnostics);
      hardware.push(...result.hardware);
      linear.push(...result.linear);
      sliding.push(...result.sliding);
      interiors.push(...result.interiors);
    }
    if (niche) {
      const board = catalog.board(unit.materials.carcass);
      if (board) {
        const trim = buildNicheTrim(unit, niche, board, solved.modules);
        panels.push(...applyMaterialOverrides(trim.panels, unit, catalog, diagnostics));
        hardware.push(...trim.hardware);
        diagnostics.push(
          ...trim.diagnostics,
          ...nicheCollisions(niche, solved.modules, trim.panels, sharedFront?.trackZone ?? 0),
        );
      }
      if (niche.topTrack === 'ceiling' && sharedFront && niche.topMax !== niche.topMin)
        diagnostics.push(error(unit.id, 'niche.ceiling', { min: niche.topMin, max: niche.topMax }));
    }
  }
  if (niches.length) project = { ...project, units };
  const exposed = visibleModuleCaps(modules, panels, hardware);
  const coupled = joinModules(modules, panels, catalog, interiors);
  diagnostics.push(...coupled.diagnostics);
  const allHardware = [...exposed, ...coupled.hardware];
  const fixings = niches.length ? placeNicheScrews(coupled.panels, allHardware, units) : undefined;
  if (fixings) diagnostics.push(...fixings.diagnostics);
  const result = {
    ...(niches.length && { niches }),
    modules,
    panels: fixings?.panels ?? coupled.panels,
    hardware: fixings?.hardware ?? allHardware,
    linear,
    sliding,
    interiors,
    diagnostics,
  };
  const geometry = { ...result, diagnostics: [...diagnostics, ...validateBuild({ project, catalog, result })] };
  const outputs = buildOutputs(project, catalog, geometry);
  return { ...geometry, ...outputs, assemblyPlan: buildAssemblyPlan(project, catalog, geometry, outputs.partLabels) };
}
