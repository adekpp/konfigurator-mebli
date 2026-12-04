import type { HardwareItem } from '@/core/catalog/types';
import type { Hole, PanelGroove, PartKey } from '@/core/engine/types';

export interface CutListRow {
  readonly lp: number;
  readonly partKeys: readonly PartKey[];
  readonly labels: readonly string[];
  readonly name: string;
  /** Kody modułów, w kolejności projektu. */
  readonly unit: string;
  readonly boardId: string;
  readonly tNom: number;
  readonly t: number;
  readonly l: number;
  readonly w: number;
  readonly qty: number;
  readonly grain: boolean;
  readonly D1: string | null;
  readonly D2: string | null;
  readonly S1: string | null;
  readonly S2: string | null;
  readonly cutL: number;
  readonly cutW: number;
  readonly serviceOps: readonly Hole[];
  readonly serviceGrooves?: readonly PanelGroove[];
  readonly notes: string;
}

interface BomItem {
  readonly itemId: string;
  readonly name: string;
  readonly verified: boolean;
}

interface PurchaseQuantity {
  /** Jeżeli podano wielkość opakowania, liczymy całe opakowania. */
  readonly packSize?: number;
  readonly packages?: number;
  readonly purchaseQty: number;
}

export interface BomHardwareRow extends BomItem, PurchaseQuantity {
  readonly note?: string;
  readonly unit: HardwareItem['unit'];
  /** Liczba faktycznie rozmieszczonych pozycji. */
  readonly qty: number;
}

export interface LinearCut {
  readonly partKey: PartKey;
  readonly label: string;
  readonly length: number;
  readonly stockLength?: number;
}

export interface CommercialStock extends PurchaseQuantity {
  readonly length: number;
  readonly qty: number;
}

export interface BomLinearRow extends BomItem {
  readonly unit: HardwareItem['unit'];
  readonly cuts: readonly LinearCut[];
  readonly totalLengthMm: number;
  readonly stock: readonly CommercialStock[];
}

export interface BomEdgeBandRow extends BomItem {
  readonly edges: number;
  readonly lengthMm: number;
  readonly allowanceMm: number;
  readonly totalLengthMm: number;
  readonly metres: number;
}

export interface BillOfMaterials {
  readonly hardware: readonly BomHardwareRow[];
  readonly linear: readonly BomLinearRow[];
  readonly edgeBands: readonly BomEdgeBandRow[];
}

export interface PanelMachining {
  readonly partKey: PartKey;
  readonly label: string;
  readonly operations: readonly Hole[];
  readonly grooves?: readonly PanelGroove[];
}

export interface BuildOutputs {
  readonly partLabels: Readonly<Record<PartKey, string>>;
  readonly cutList: readonly CutListRow[];
  readonly bom: BillOfMaterials;
  readonly machining: readonly PanelMachining[];
}
