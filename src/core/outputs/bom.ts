import type { Catalog, HardwareItem } from '@/core/catalog/types';
import type { HardwarePlacement, LinearPart, Panel, PartKey } from '@/core/engine/types';
import { PANEL_EDGES } from '@/core/geometry/panelFrame';
import { planLinearStock } from './linearStock';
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

function hardwareRows(
  hardware: ReadonlyArray<Pick<HardwarePlacement, 'itemId' | 'siteSpecification'>>,
  catalog: Catalog,
): readonly BomHardwareRow[] {
  const counts = new Map<string, number>();
  const siteOrders = new Map<string, Map<string, number>>();
  for (const { itemId, siteSpecification } of hardware) {
    counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
    if (siteSpecification) {
      const orders = siteOrders.get(itemId) ?? new Map<string, number>();
      orders.set(siteSpecification, (orders.get(siteSpecification) ?? 0) + 1);
      siteOrders.set(itemId, orders);
    }
  }
  return [...counts.keys()].sort().map((itemId) => {
    const qty = counts.get(itemId) ?? 0;
    const item = catalog.item(itemId);
    const orders = siteOrders.get(itemId);
    return {
      ...itemDetails(itemId, item),
      qty,
      ...purchase(qty, item?.pack),
      ...(orders && { note: [...orders].map(([spec, n]) => `${n} × ${spec}`).join(' | ') }),
    };
  });
}

function linearRows(
  linear: readonly LinearPart[],
  catalog: Catalog,
  labels: Readonly<Record<PartKey, string>>,
  kerf: number,
): readonly BomLinearRow[] {
  const byItem = new Map<string, LinearCut[]>();
  for (const part of linear) {
    const { key: partKey, itemId, length } = part;
    const cut = {
      partKey,
      label: labels[partKey] ?? partKey,
      length,
    };
    const cuts = byItem.get(itemId);
    if (cuts) cuts.push(cut);
    else byItem.set(itemId, [cut]);
  }
  return [...byItem.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([itemId, cuts]) => {
      const item = catalog.item(itemId);
      const totalLengthMm = cuts.reduce((sum, cut) => sum + cut.length, 0);
      const lengths = item?.kind === 'track' || item?.kind === 'profile' ? item.stockLengths : undefined;
      const stockCounts = new Map<number, number>();
      const cutStocks = new Map<PartKey, number>();
      if (lengths) {
        for (const bar of planLinearStock(cuts, lengths, kerf).bars) {
          stockCounts.set(bar.length, (stockCounts.get(bar.length) ?? 0) + 1);
          for (const { part } of bar.cuts) cutStocks.set(part.partKey, bar.length);
        }
      }
      const stock = [...stockCounts.entries()]
        .sort(([a], [b]) => a - b)
        .map(([length, qty]) => ({ length, qty, ...purchase(qty, item?.pack) }));
      return {
        ...itemDetails(itemId, item),
        totalLengthMm,
        cuts: cuts.map((cut) => {
          const stockLength = cutStocks.get(cut.partKey);
          return stockLength === undefined ? cut : { ...cut, stockLength };
        }),
        stock,
      };
    });
}

function edgeBandRows(panels: readonly Panel[], catalog: Catalog, allowance: number): readonly BomEdgeBandRow[] {
  const counts = new Map<string, { edges: number; lengthMm: number }>();
  for (const panel of panels) {
    for (const edge of PANEL_EDGES) {
      const id = panel.edges[edge];
      if (!id) continue;
      const blank = panel.scribeBlank ?? panel;
      const length = edge === 'D1' || edge === 'D2' ? blank.l : blank.w;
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
  readonly hardware: ReadonlyArray<Pick<HardwarePlacement, 'itemId' | 'siteSpecification'>>;
  readonly linear: readonly LinearPart[];
  readonly catalog: Catalog;
  readonly bandAllowance: number;
  readonly kerf: number;
  readonly partLabels: Readonly<Record<PartKey, string>>;
}): BillOfMaterials {
  const { panels, hardware, linear, catalog, bandAllowance, partLabels } = input;
  return {
    hardware: hardwareRows(hardware, catalog),
    linear: linearRows(linear, catalog, partLabels, input.kerf),
    edgeBands: edgeBandRows(panels, catalog, bandAllowance),
  };
}
