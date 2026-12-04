import type { Catalog, HardwareItem } from '@/core/catalog/types';
import type { HardwarePlacement, LinearPart, Panel, PartKey } from '@/core/engine/types';
import { PANEL_EDGES } from '@/core/geometry/panelFrame';
import type { BillOfMaterials, BomEdgeBandRow, BomHardwareRow, BomLinearRow, LinearCut } from './types';

function purchase(qty: number, packSize: number | undefined) {
  if (packSize === undefined) return { purchaseQty: qty };
  const packages = Math.ceil(qty / packSize);
  return { packSize, packages, purchaseQty: packages * packSize };
}

function itemDetails(itemId: string, item: HardwareItem | undefined) {
  return {
    itemId,
    name: item?.name ?? itemId,
    verified: item?.verified ?? false,
    unit: item?.unit ?? 'szt',
  } as const;
}

function hardwareRows(hardware: readonly HardwarePlacement[], catalog: Catalog): readonly BomHardwareRow[] {
  const counts = new Map<string, number>();
  for (const { itemId } of hardware) counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
  return [...counts.keys()].sort().map((itemId) => {
    const qty = counts.get(itemId) ?? 0;
    const item = catalog.item(itemId);
    return { ...itemDetails(itemId, item), qty, ...purchase(qty, item?.pack) };
  });
}

function linearRows(
  linear: readonly LinearPart[],
  catalog: Catalog,
  labels: Readonly<Record<PartKey, string>>,
): readonly BomLinearRow[] {
  const byItem = new Map<string, LinearCut[]>();
  for (const part of linear) {
    const { key: partKey, itemId, length, stockLength } = part;
    const cut = {
      partKey,
      label: labels[partKey] ?? partKey,
      length,
      ...(stockLength === undefined ? {} : { stockLength }),
    };
    const cuts = byItem.get(itemId);
    if (cuts) cuts.push(cut);
    else byItem.set(itemId, [cut]);
  }
  return [...byItem.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([itemId, cuts]) => {
      const item = catalog.item(itemId);
      const stockCounts = new Map<number, number>();
      let totalLengthMm = 0;
      for (const cut of cuts) {
        totalLengthMm += cut.length;
        if (cut.stockLength !== undefined) {
          stockCounts.set(cut.stockLength, (stockCounts.get(cut.stockLength) ?? 0) + 1);
        }
      }
      const stock = [...stockCounts.entries()]
        .sort(([a], [b]) => a - b)
        .map(([length, qty]) => ({ length, qty, ...purchase(qty, item?.pack) }));
      return { ...itemDetails(itemId, item), totalLengthMm, cuts, stock };
    });
}

function edgeBandRows(panels: readonly Panel[], catalog: Catalog, allowance: number): readonly BomEdgeBandRow[] {
  const counts = new Map<string, { edges: number; lengthMm: number }>();
  for (const panel of panels) {
    for (const edge of PANEL_EDGES) {
      const id = panel.edges[edge];
      if (!id) continue;
      const length = edge === 'D1' || edge === 'D2' ? panel.l : panel.w;
      const group = counts.get(id);
      if (group) {
        group.edges++;
        group.lengthMm += length;
      } else {
        counts.set(id, { edges: 1, lengthMm: length });
      }
    }
  }

  return [...counts.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([itemId, { edges, lengthMm }]) => {
      const band = catalog.edgeBand(itemId);
      const allowanceMm = edges * allowance;
      const totalLengthMm = lengthMm + allowanceMm;
      return {
        itemId,
        name: band?.name ?? itemId,
        verified: band?.verified ?? false,
        edges,
        lengthMm,
        allowanceMm,
        totalLengthMm,
        metres: totalLengthMm / 1000,
      };
    });
}

export function buildBom(input: {
  readonly panels: readonly Panel[];
  readonly hardware: readonly HardwarePlacement[];
  readonly linear: readonly LinearPart[];
  readonly catalog: Catalog;
  readonly bandAllowance: number;
  readonly partLabels: Readonly<Record<PartKey, string>>;
}): BillOfMaterials {
  const { panels, hardware, linear, catalog, bandAllowance, partLabels } = input;
  return {
    hardware: hardwareRows(hardware, catalog),
    linear: linearRows(linear, catalog, partLabels),
    edgeBands: edgeBandRows(panels, catalog, bandAllowance),
  };
}
