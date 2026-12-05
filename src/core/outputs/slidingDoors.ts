import { stockManufacturerCode } from '@/core/catalog/stock';
import type { Catalog, CatalogMeta } from '@/core/catalog/types';
import type { BuildResult, SlidingFrontLayout } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { FOCUS_II_WORKSHOP_NOTE, geminiMachining } from './geminiMachining';
import { moduleCode } from './labels';
import { planLinearStock } from './linearStock';
import {
  type DoorFilling,
  type DoorLinearCut,
  type DoorOrder,
  type DoorStockBar,
  doorLocation,
  type SlidingDoorDocuments,
} from './slidingDoorTypes';
import type { CutListRow } from './types';

export type {
  DoorFilling,
  DoorLeaf,
  DoorLinearCut,
  DoorOrder,
  DoorStockBar,
  SlidingDoorDocuments,
} from './slidingDoorTypes';

/** Korzysta z wymiarów do cięcia i nadpisań materiałowych tej samej formatki, która trafia do hurtowni. */
function fillingForOrder(
  part: SlidingFrontLayout['leaves'][number]['fillings'][number],
  list: ReadonlyMap<string, CutListRow>,
  build: BuildResult,
  catalog: Catalog,
  workshopNote: string,
): DoorFilling | null {
  const { key } = part;
  const label = build.partLabels[key] ?? key;
  if (part.kind !== 'board') {
    const glass = catalog.glass(part.materialId);
    if (!glass || glass.kind !== part.kind) return null;
    return {
      kind: part.kind,
      label,
      materialId: glass.id,
      materialName: glass.name,
      thickness: part.thickness,
      width: part.width,
      height: part.height,
      edgeFinish: glass.edgeFinish,
      safety: glass.safety,
      grain: false,
      verified: glass.verified,
      notes: glass.remarks ?? '',
    };
  }
  const row = list.get(key);
  if (!row) return null;
  const board = catalog.board(row.boardId);
  return {
    kind: 'board',
    label,
    materialId: row.boardId,
    materialName: board?.name ?? row.boardId,
    width: row.cutW,
    height: row.cutL,
    thickness: row.t,
    grain: row.grain,
    verified: board?.verified ?? false,
    notes: [row.notes, workshopNote].filter(Boolean).join(' '),
  };
}

function linearCuts(
  layout: SlidingFrontLayout,
  build: BuildResult,
  catalog: Catalog,
  unitCode: string,
  side: DoorOrder['side'],
): DoorLinearCut[] {
  const prefix = `${layout.partPrefix}/`;
  const cuts: DoorLinearCut[] = [];
  function append(id: string, label: string, itemId: string, length: number, kind: DoorLinearCut['kind']) {
    const item = catalog.item(itemId);
    cuts.push({
      id,
      label,
      itemId,
      itemName: item?.name ?? itemId,
      unitCode,
      ...(side && { side }),
      kind,
      length,
      verified: item?.verified ?? false,
    });
  }
  for (const part of build.linear) {
    if (!part.key.startsWith(prefix)) continue;
    const track = layout.tracks.some(({ itemId }) => itemId === part.itemId);
    append(part.key, build.partLabels[part.key] ?? part.key, part.itemId, part.length, track ? 'track' : 'profile');
  }
  // Silnik pozostawia w geometrii także tor dłuższy od wszystkich sztang; nie wolno go zgubić w liście cięć.
  for (const track of layout.tracks) {
    if (!cuts.some((cut) => cut.itemId === track.itemId)) {
      const suffix = track.position === 'top' ? 'TG' : 'TD';
      const location = side ? (side === 'rear' ? '-TYL' : '-PRZ') : '';
      append(prefix + suffix, `${unitCode}${location}-${suffix}`, track.itemId, track.length, 'track');
    }
  }
  return cuts;
}

function stockForDoors(cuts: readonly DoorLinearCut[], kerf: number, catalog: Catalog) {
  const bars: DoorStockBar[] = [];
  const unplaced: DoorLinearCut[] = [];
  for (const [itemId, group] of Map.groupBy(cuts, (cut) => cut.itemId)) {
    const item = catalog.item(itemId);
    const stockLengths = item?.kind === 'track' || item?.kind === 'profile' ? item.stockLengths : undefined;
    const plan = planLinearStock(group, stockLengths ?? [], kerf);
    for (const bar of plan.bars) {
      const code = stockManufacturerCode(item, bar.length);
      bars.push({
        itemId,
        itemName: item?.name ?? itemId,
        ...(code && { manufacturerCode: code }),
        length: bar.length,
        remainder: bar.remainder,
        sawCuts: bar.sawCuts,
        cuts: bar.cuts.map(({ start, part }) => ({ id: part.id, label: part.label, length: part.length, start })),
      });
    }
    unplaced.push(...plan.unplaced);
  }
  return { bars, unplaced };
}

/** Obie ścieżki eksportu czytają jeden wynik silnika, łącznie z materiałami poszczególnych skrzydeł. */
export function slidingDoorDocuments(project: Project, build: BuildResult, catalog: Catalog): SlidingDoorDocuments {
  const fronts: DoorOrder[] = [];
  const cuts: DoorLinearCut[] = [];
  const warnings = new Set<string>();
  const layouts = new Map(build.sliding.map((layout) => [layout.frontId, layout]));
  const rearModules = new Set(build.sliding.filter(({ side }) => side === 'rear').map(({ tierId }) => tierId));
  const modules = new Map(build.modules.map((module) => [module.tierId, module]));
  const panels = new Map(build.cutList.flatMap((row) => row.partKeys.map((key) => [key, row] as const)));
  let complete = true;
  function warnIfUnverified(entry: CatalogMeta | undefined) {
    if (entry && !entry.verified) warnings.add(`${entry.name} — ${entry.remarks ?? 'potwierdź dane z dostawcą.'}`);
  }
  for (const unit of project.units) {
    for (const front of unit.fronts) {
      if (front.kind !== 'sliding') continue;
      const layout = layouts.get(front.id);
      if (!layout) {
        complete = false;
        warnings.add(`${unit.code} — brak obliczeń drzwi ${front.id}.`);
        continue;
      }
      const module = modules.get(layout.tierId);
      const code = module ? moduleCode(unit, module.bodyIndex, module.tierIndex) : unit.code;
      const side = rearModules.has(layout.tierId) ? (layout.side ?? 'front') : undefined;
      const location = doorLocation({ unitCode: code, ...(side && { side }) });
      const system = catalog.slidingSystem(layout.systemId);
      warnIfUnverified(system);
      if (system?.kitItemId) warnIfUnverified(catalog.item(system.kitItemId));
      for (const itemId of system?.leafItemIds ?? []) warnIfUnverified(catalog.item(itemId));
      const overlap = build.diagnostics.find(
        (d) => d.key === 'partition.underOverlap' && d.targets.nodes?.includes(front.id),
      );
      if (overlap) {
        warnings.add(
          `${location} — liczba zakładek drzwi bez przegrody pod spodem: ${overlap.params.count}. Sprawdź dostęp do wnętrza szafy.`,
        );
      }
      const workshopNote = geminiMachining(layout.systemId) === 'focusII' ? FOCUS_II_WORKSHOP_NOTE : '';
      const leaves = layout.leaves.map((leaf, index) => {
        const fills = leaf.fillings.flatMap((part) => {
          const filling = fillingForOrder(part, panels, build, catalog, workshopNote);
          if (!filling) return [];
          warnIfUnverified(
            filling.kind === 'board' ? catalog.board(filling.materialId) : catalog.glass(filling.materialId),
          );
          return [filling];
        });
        const requested = front.leaves[index]?.fillings;
        if (
          fills.length !== Math.max(1, requested?.length ?? 0) ||
          requested?.some((part, i) => part.kind !== fills[i]?.kind)
        ) {
          complete = false;
          warnings.add(`${location} — brak formatki wypełnienia skrzydła ${index + 1}.`);
        }
        return { number: index + 1, channel: leaf.channel, width: layout.leafW, height: layout.leafH, fillings: fills };
      });
      fronts.push({
        unitCode: code,
        frontId: front.id,
        ...(side && { side }),
        systemId: layout.systemId,
        systemName: system?.name ?? layout.systemId,
        openingWidth: layout.opening.x1 - layout.opening.x0,
        openingHeight: layout.opening.y1 - layout.opening.y0,
        softClose: front.softClose,
        ...(layout.softCloseName === undefined ? {} : { softCloseName: layout.softCloseName }),
        leaves,
      });
      cuts.push(...linearCuts(layout, build, catalog, code, side));
    }
  }
  const orderWarnings = [...warnings];
  const kerf = project.cuttingService.kerf;
  for (const cut of cuts) warnIfUnverified(catalog.item(cut.itemId));
  const { bars, unplaced } = stockForDoors(cuts, kerf, catalog);
  if (cuts.length > 0) warnings.add('Rzaz pochodzi z profilu hurtowni. Potwierdź jego wartość dla cięcia aluminium.');
  for (const cut of unplaced)
    warnings.add(`${cut.itemName} — brak dostępnej długości handlowej na odcinek ${cut.label}.`);
  return {
    projectName: project.name,
    complete,
    kerf,
    fronts,
    cuts,
    bars,
    unplaced,
    orderWarnings,
    warnings: [...warnings],
  };
}
