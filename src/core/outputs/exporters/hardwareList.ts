import { stockManufacturerCode } from '@/core/catalog/stock';
import type { Catalog, EdgeBand, HardwareItem } from '@/core/catalog/types';
import type { BillOfMaterials, BomLinearRow, LinearCut } from '../types';
import { type CutListCell, decimalForCutList } from './cutListTables';
import { encodeCsvRows } from './universalCsv';

export const HARDWARE_LIST_COLUMNS = [
  { key: 'category', label: 'Rodzaj' },
  { key: 'itemId', label: 'ID katalogowe' },
  { key: 'maker', label: 'Producent' },
  { key: 'manufacturerCode', label: 'Kod producenta' },
  { key: 'name', label: 'Nazwa' },
  { key: 'qty', label: 'Ilość potrzebna' },
  { key: 'purchaseQty', label: 'Do zakupu' },
  { key: 'unit', label: 'Jednostka' },
  { key: 'packSize', label: 'Wielkość opakowania' },
  { key: 'packages', label: 'Liczba opakowań' },
  { key: 'stockLength', label: 'Długość handlowa (mm)' },
  { key: 'cuts', label: 'Odcinki do cięcia (mm)' },
  { key: 'alternatives', label: 'Zamienniki' },
  { key: 'verified', label: 'Zweryfikowano' },
  { key: 'notes', label: 'Uwagi' },
] as const satisfies readonly { key: keyof HardwareListRow; label: string }[];

export type HardwareListRow = ReturnType<typeof row>;

interface Quantity {
  qty: number;
  purchaseQty: number | null;
  unit: HardwareItem['unit'];
  packSize?: number;
  packages?: number;
  stockLength?: number;
  cuts?: readonly LinearCut[];
  note?: string;
}

function describeCuts(cuts: readonly LinearCut[]): string {
  const counts = new Map<number, number>();
  for (const cut of cuts) counts.set(cut.length, (counts.get(cut.length) ?? 0) + 1);
  return [...counts].map(([length, count]) => `${count} × ${decimalForCutList(length)}`).join(' | ');
}

function row(
  category: 'Okucie' | 'Element liniowy' | 'Obrzeże',
  item: { itemId: string; name: string; verified: boolean },
  entry: HardwareItem | EdgeBand | undefined,
  order: Quantity,
) {
  const notes = [order.note, entry?.remarks].filter(Boolean).join(' ');
  const stockCode = entry && 'kind' in entry ? stockManufacturerCode(entry, order.stockLength) : undefined;
  return {
    category,
    itemId: item.itemId,
    maker: entry?.maker ?? null,
    manufacturerCode: stockCode ?? entry?.manufacturerCode ?? null,
    name: item.name,
    qty: order.qty,
    purchaseQty: order.purchaseQty,
    unit: order.unit,
    packSize: order.packSize ?? null,
    packages: order.packages ?? null,
    stockLength: order.stockLength ?? null,
    cuts: order.cuts?.length ? describeCuts(order.cuts) : null,
    alternatives: entry?.alternatives?.join(' | ') ?? null,
    verified: item.verified && entry?.verified === true,
    notes: notes || null,
  };
}

function linearRows(item: BomLinearRow, catalog: Catalog): HardwareListRow[] {
  const entry = catalog.item(item.itemId);
  const cutsByStock = new Map<number | undefined, LinearCut[]>();
  for (const cut of item.cuts) {
    const group = cutsByStock.get(cut.stockLength);
    if (group) group.push(cut);
    else cutsByStock.set(cut.stockLength, [cut]);
  }
  // Każda długość handlowa ma odrębną liczbę sztuk i opakowań w BOM.
  const result = item.stock.map((stock) =>
    row('Element liniowy', item, entry, {
      ...stock,
      unit: 'szt',
      stockLength: stock.length,
      cuts: cutsByStock.get(stock.length) ?? [],
    }),
  );
  const unmatched = cutsByStock.get(undefined);
  if (unmatched) {
    const byMetre = item.unit === 'mb';
    const qty = byMetre ? unmatched.reduce((sum, cut) => sum + cut.length, 0) / 1000 : unmatched.length;
    result.push(
      row('Element liniowy', item, entry, {
        qty,
        unit: item.unit,
        purchaseQty: byMetre ? qty : null,
        cuts: unmatched,
        note: byMetre
          ? 'Długość netto do cięcia. Potwierdź dostępność odcinków.'
          : 'Brak dobranej długości handlowej. Ustal sposób zakupu.',
      }),
    );
  }
  return result;
}

/** Zestawienie zakupowe wyliczone z jednego wyniku silnika, wspólne dla podglądu i eksportu. */
export function hardwareListItems(bom: BillOfMaterials, catalog: Catalog): HardwareListRow[] {
  const rows = bom.hardware.map((item) => row('Okucie', item, catalog.item(item.itemId), item));
  for (const item of bom.linear) rows.push(...linearRows(item, catalog));
  for (const band of bom.edgeBands) {
    rows.push(
      row('Obrzeże', band, catalog.edgeBand(band.itemId), {
        qty: band.lengthMm / 1000,
        purchaseQty: band.metres,
        unit: 'mb',
        note: `Liczba krawędzi: ${band.edges}. Łączny naddatek: ${decimalForCutList(band.allowanceMm)} mm.`,
      }),
    );
  }
  return rows;
}

export function hardwareListCell(row: HardwareListRow, key: keyof HardwareListRow): CutListCell {
  const value = row[key];
  if (typeof value === 'boolean') return value ? 'Tak' : 'Nie';
  return value;
}

export function hardwareListTable(
  bom: BillOfMaterials,
  catalog: Catalog,
): {
  header: readonly string[];
  rows: readonly (readonly CutListCell[])[];
} {
  return {
    header: HARDWARE_LIST_COLUMNS.map(({ label }) => label),
    rows: hardwareListItems(bom, catalog).map((item) =>
      HARDWARE_LIST_COLUMNS.map(({ key }) => hardwareListCell(item, key)),
    ),
  };
}

export function hardwareListCsv(bom: BillOfMaterials, catalog: Catalog): string {
  const { header, rows } = hardwareListTable(bom, catalog);
  return encodeCsvRows([header, ...rows]);
}
