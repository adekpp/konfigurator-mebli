import type { AssemblyPlan } from '@/core/assembly/types';
import type { AccessoryKit, SlidingDeriveResult } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import type { SignedAxis } from '@/core/geometry/axis6';
import type { PanelEdge, PanelFace, PanelPlacement, PanelSize } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import type { Filling } from '@/core/model/schema';
import type { BuildOutputs } from '@/core/outputs/types';
import type { NicheLayout } from './layout/niche';
import type { InteriorDivider, InteriorNode, InteriorRail } from './layout/solve';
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
  /** Przestrzeń zajęta przez mocowanie wsuwane w punkt trasowania. Nie zmienia wymiarów pracy na karcie. */
  readonly fastener?: { readonly dia: number; readonly depth: number };
  /** Przy pogłębieniu pod łeb głębokość może zależeć od wybranego wkrętu. */
  readonly cb?: { readonly dia: number; readonly depth?: number };
  readonly purpose: string;
  readonly by: 'service' | 'diy';
}

/** Rowek przelotowy równoległy do D2, od S1 do S2; inset od D2 do bliższej ścianki rowka. */
export interface PanelGroove {
  readonly face: 'A' | 'B';
  readonly inset: number;
  readonly width: number;
  readonly depth: number;
  readonly by: 'diy' | 'service';
}

export interface Panel extends PanelSize {
  /** Prostokątny półfabrykat do docięcia na miejscu; model pokazuje obwiednię po dopasowaniu. */
  readonly scribeBlank?: { readonly l: number; readonly w: number };
  readonly grooves?: readonly PanelGroove[];
  readonly key: PartKey;
  readonly role: PanelRole;
  readonly boardId: string;
  /** Nadpisanie kierunku rozkroju/dekoru niezależne od fizycznego materiału. */
  readonly grain?: boolean;
  readonly placement: PanelPlacement;
  readonly edges: Readonly<Partial<Record<PanelEdge, string>>>;
  readonly machining: readonly Hole[];
  /** Tolerancja wymiaru krytycznego w mm (np. wypełnienie wsuwane w profile drzwi). */
  readonly fitTolerance?: number;
  /** Element montowany w okuciach. Katalog określa wymiar gotowy bez domyślnego obrzeża. */
  readonly unbanded?: true;
  /** Zakres gotowej długości między powierzchniami montażowymi dla elementów szuflady. */
  readonly lengthLimits?: { readonly min: number; readonly max: number };
}

export interface HardwarePlacement {
  readonly itemId: string;
  /** Oznaczenie mebla i specyfikacja mocowania budowlanego z jego pomiarów. */
  readonly siteSpecification?: string;
  readonly position: Vec3;
  /** Powiązanie ze złożeniem mebla nadane w miejscu, w którym generator rozmieszcza okucie. */
  readonly assembly: {
    readonly action:
      | 'join'
      | 'camMount'
      | 'finish'
      | 'back'
      | 'anchor'
      | 'shelf'
      | 'rail'
      | 'leaf'
      | 'track'
      | 'drawerFacade'
      | 'leg'
      | 'drawerRunner'
      | 'drawerBox'
      | 'drawerBottom'
      | 'nicheTrim'
      | 'hinge'
      | 'hingePlate'
      | 'frontPull'
      | 'accessory'
      | 'couple';
    readonly parts: readonly PartKey[];
    /** Strona, od której trzeba dosięgnąć gniazda mimośrodu po połączeniu. */
    readonly access?: SignedAxis;
  };
}

export interface LinearPart {
  readonly key: PartKey;
  readonly itemId: string;
  readonly length: number;
  readonly stockLength?: number;
}

export interface Opening {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly zRear: number;
  readonly zFront: number;
}

/** Układ zamkniętych drzwi w układzie świata bryły. */
export interface SlidingFillingPart {
  readonly key: PartKey;
  readonly kind: Filling['kind'];
  readonly materialId: string;
  readonly width: number;
  readonly height: number;
  readonly thickness: number;
  readonly bounds: Box3;
}

export interface SlidingFrameProfile {
  readonly key: PartKey;
  readonly role: 'handle' | 'topRail' | 'bottomRail' | 'divider';
  readonly bounds: Box3;
}

export interface SlidingFrontLayout extends Omit<SlidingDeriveResult, 'leaves' | 'overlapCentres'> {
  readonly nicheMount?: 'header' | 'ceiling';
  /** Elementy od tyłu są obrócone w świecie. Numeracja i wzory systemu biegną od lewej strony użytkownika. */
  readonly side?: 'rear';
  readonly partPrefix: string;
  readonly frontId: string;
  readonly tierId: string;
  readonly systemId: string;
  readonly opening: Opening;
  readonly trackZone: number;
  readonly leafY0: number;
  readonly leafY1: number;
  readonly overlapCentres: readonly number[];
  readonly leaves: readonly (SlidingDeriveResult['leaves'][number] & {
    readonly zCentre: number;
    readonly fillingKey?: PartKey;
    readonly fillings: readonly SlidingFillingPart[];
    readonly profiles?: readonly SlidingFrameProfile[];
    /** Łączna masa płyt i tafli w skrzydle, bez profili i okuć. */
    readonly fillingMassKg?: number;
  })[];
}

export interface InteriorLeg {
  readonly shaftSize: number;
  readonly plateSize: number;
  readonly section: 'square' | 'round';
  readonly key: PartKey;
  readonly itemId: string;
  readonly centre: Vec3;
  readonly height: number;
}
export interface InteriorLayout {
  readonly hinged?: readonly HingedLeaf[];
  readonly legs?: readonly InteriorLeg[];
  readonly unitId: string;
  readonly tierId: string;
  readonly nodes: readonly InteriorNode[];
  readonly dividers: readonly InteriorDivider[];
  readonly rails: readonly InteriorRail[];
  readonly drawers: readonly InteriorDrawer[];
  readonly accessories?: readonly InteriorAccessory[];
}

export interface InteriorAccessory {
  readonly kind: 'shoeRack' | 'trouserRack' | 'lift';
  readonly key: PartKey;
  readonly cellId: string;
  readonly itemId: string;
  readonly hosts: readonly PartKey[];
  /** Obwiednia mechanizmu zamkniętego, w osiach szafy. */
  readonly bounds: Box3;
  /** Obrys bezpiecznego miejsca w ruchu; przed szafą użytkownik weryfikuje wolną przestrzeń. */
  readonly movement: Box3;
  readonly frontClearance: number;
  readonly offset: number;
  readonly spec: AccessoryKit['spec'];
  readonly parking: Readonly<Record<string, number>>;
}

export interface HingedLeaf {
  readonly key: PartKey;
  readonly frontId: string;
  readonly covers: string;
  readonly systemId: string;
  readonly style: 'overlay' | 'inset';
  readonly variant: 'full' | 'half' | 'inset';
  readonly side: 'L' | 'R';
  readonly bounds: Box3;
  readonly support: PartKey;
  readonly hingeItemId: string;
  readonly cupB: number;
  readonly overlay: number;
  readonly adjustment: number;
  readonly angle: number;
  readonly hinges: readonly number[];
  readonly massKg: number;
  readonly pullId: string | undefined;
  readonly pullBounds?: Box3;
}

export interface InteriorDrawer {
  readonly cellId: string;
  readonly id: string;
  readonly nl: number;
  readonly runnerItemId: string;
  readonly systemId: string;
  readonly leftSpacer: number;
  readonly rightSpacer: number;
  readonly boxWidth: number;
  readonly sideClearance: number;
  readonly facade?: {
    readonly key: PartKey;
    readonly handleId: string;
    readonly handleCentre: Vec3;
    readonly length: number;
    readonly width: number;
    readonly projection: number;
    readonly pitch: number;
    readonly stabilizers: readonly Vec3[];
  };
  readonly runnerHeight: number;
  readonly runnerY: number;
  readonly left: PartKey;
  readonly right: PartKey;
  readonly front: PartKey;
  readonly back: PartKey;
  readonly bottom: PartKey;
  readonly supports: readonly PartKey[];
  readonly spacers: readonly PartKey[];
  readonly undermount?: {
    readonly systemName: string;
    readonly boxDepth: number;
    readonly bottomRecess: number;
    readonly runnerFront: number;
    readonly runnerWidth: number;
    readonly screwOffsets: readonly number[];
    readonly catchInstruction: string;
    readonly rearInstruction: string;
    readonly maxLoadKg: number;
  };
  /** Handlowe elementy szuflady metalowej. Obwiednie służą do rzutów i sprawdzenia kolizji. */
  readonly metal?: {
    readonly heightClass: 'M' | 'K';
    readonly profiles: readonly {
      key: PartKey;
      parent: PartKey;
      role: 'left' | 'right' | 'front' | 'frontBracket' | 'handle' | 'runner';
      bounds: Box3;
    }[];
    readonly screwOffsets: readonly number[];
    readonly runnerFront: number;
  };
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

/** Osobny fizyczny korpus, z własnymi bokami, wieńcami i plecami. Indeksy od zera. */
export interface CarcassModule {
  readonly unitId: string;
  readonly bodyId: string;
  readonly tierId: string;
  readonly bodyIndex: number;
  readonly tierIndex: number;
  readonly partPrefix: string;
  readonly bounds: Box3;
}

/** Wspólne dane dla widoków i eksportów w układzie świata danego mebla, od lewego dolnego tylnego narożnika. */
export interface BuildGeometry {
  readonly niches?: readonly NicheLayout[];
  readonly modules: readonly CarcassModule[];
  readonly panels: readonly Panel[];
  readonly hardware: readonly HardwarePlacement[];
  readonly linear: readonly LinearPart[];
  readonly sliding: readonly SlidingFrontLayout[];
  readonly interiors: readonly InteriorLayout[];
  readonly diagnostics: readonly Diagnostic[];
}

export interface BuildResult extends BuildOutputs, BuildGeometry {
  readonly assemblyPlan: AssemblyPlan;
}
