import type { EditCommand } from '@/core/edit/commands';
import type { PanelEdge, PanelFace, PanelPlacement, PanelSize } from '@/core/geometry/panelFrame';
import type { Vec3 } from '@/core/geometry/vec';
import type { PanelRole } from './parts/roles';

export type PartKey = string;

export interface Hole {
  readonly kind: 'hole';
  readonly face: PanelFace;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly dia: number;
  readonly depth: number | 'through';
  readonly cb?: { readonly dia: number; readonly depth: number };
  readonly purpose: string;
  readonly by: 'service' | 'diy';
}

export interface Panel extends PanelSize {
  readonly key: PartKey;
  readonly role: PanelRole;
  readonly boardId: string;
  readonly placement: PanelPlacement;
  readonly edges: Readonly<Partial<Record<PanelEdge, string>>>;
  readonly machining: readonly Hole[];
}

export interface HardwarePlacement {
  readonly itemId: string;
  readonly position: Vec3;
}

export interface LinearPart {
  readonly key: PartKey;
  readonly itemId: string;
  readonly length: number;
}

export interface Diagnostic {
  readonly ruleId: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly key: string;
  readonly params: Readonly<Record<string, number | string>>;
  readonly targets: {
    readonly parts?: readonly PartKey[];
    readonly nodes?: readonly string[];
  };
  readonly fixes?: readonly { readonly key: string; readonly commands: readonly EditCommand[] }[];
}

/** Wspólne dane dla widoków i eksportów, w ramie świata danej bryły. */
export interface BuildResult {
  readonly panels: readonly Panel[];
  readonly hardware: readonly HardwarePlacement[];
  readonly linear: readonly LinearPart[];
  readonly diagnostics: readonly Diagnostic[];
}
