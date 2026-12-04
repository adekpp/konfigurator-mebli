import type { PartKey } from '@/core/engine/types';
import type { SignedAxis } from '@/core/geometry/axis6';

export type Phase = 'P0' | 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'P7' | 'P8' | 'P9' | 'P10' | 'P11';
export type AssemblyAction =
  | 'inventory'
  | 'drill'
  | 'assemble'
  | 'premount'
  | 'lay'
  | 'attach'
  | 'flip'
  | 'square'
  | 'nail'
  | 'raise'
  | 'seat'
  | 'level'
  | 'fix'
  | 'insert'
  | 'hang'
  | 'adjust'
  | 'finish';
export type AssemblyWarning = 'twoPersons' | 'orientation' | 'diagonals' | 'wallFixing' | 'ceiling' | 'verifyHardware';
export type AssemblyTool =
  | 'tape'
  | 'pencil'
  | 'drill'
  | 'router'
  | 'metalBits'
  | 'depthStop'
  | 'drillGuide'
  | 'driver'
  | 'hex4'
  | 'hammer'
  | 'level'
  | 'wallDetector'
  | 'handling';

export interface AssemblyCamera {
  /** Orientacja korpusu na stanowisku; luźne elementy pokazuje widok detail/top. */
  readonly pose: 'standing' | 'lyingOnLeft' | 'lyingOnBack' | 'frontDown';
  readonly view: 'iso' | 'front' | 'rear' | 'top' | 'detail';
  readonly focus: readonly PartKey[];
  /** Na stanowisku roboczym obraca się tylko ten korpus, niezależnie od złożonych już sąsiadów. */
  readonly workpiece?: string;
  /** Kierunek od montowanej pozycji i przesunięcie poglądowe w mm w osiach szafy. */
  readonly explode: readonly { readonly key: PartKey; readonly dir: SignedAxis; readonly dist: number }[];
}

export interface AssemblyStep {
  readonly id: string;
  readonly unitId: string;
  readonly phase: Phase;
  readonly action: AssemblyAction;
  readonly titleKey: string;
  readonly title: string;
  readonly instruction: string;
  /** new = pierwszy montaż fizycznej części w korpusie lub podzespole, context = część pokazywana w czynności. */
  readonly parts: readonly { readonly key: PartKey; readonly state: 'new' | 'context' }[];
  /** Łączne zużycie w tym kroku (uwzględnia już repeat); joints to unikatowe powiązania z generatora okuć. */
  readonly hardware: readonly {
    readonly itemId: string;
    readonly qty: number;
    readonly joints: readonly (readonly PartKey[])[];
  }[];
  readonly tools: readonly AssemblyTool[];
  readonly warnings: readonly AssemblyWarning[];
  readonly camera: AssemblyCamera;
  readonly repeat: number;
  readonly dependsOn: readonly string[];
  /** Indeksy (od zera) wyłącznie operacji DIY w panel.machining; pełny kształt wiercenia pozostaje w build(). */
  readonly drilling: readonly { readonly partKey: PartKey; readonly holeIndices: readonly number[] }[];
}

export interface AssemblyBlocker {
  readonly unitId: string;
  readonly reason: 'standUp' | 'buildError' | 'unsupported';
  readonly diagnosticKeys: readonly string[];
  readonly message: string;
}

export interface AssemblyPlan {
  readonly steps: readonly AssemblyStep[];
  readonly blockers: readonly AssemblyBlocker[];
}
