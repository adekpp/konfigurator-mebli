/**
 * Typy katalogu (ADR 0005). Rdzeń zna tylko te interfejsy; implementacje i dane producentów są w `src/catalog/`
 * i trafiają do silnika przez `build(project, catalog)`.
 *
 * Zasada: każda liczba w katalogu ma źródło (`sources[]` z URL) i jawną flagę `verified`. Wartość bez potwierdzenia
 * producenta → `verified: false` + issue z etykietą `needs-verification`.
 */
import { z } from 'zod';
import { CuttingServiceProfileSchema, type Precision } from '@/core/model/cuttingService';
import { CatalogIdSchema, type Filling } from '@/core/model/schema';

export const SourceSchema = z.strictObject({
  url: z.string().regex(/^https:\/\/\S+$/, 'Źródło musi być adresem https://'),
  /** Co dokładnie potwierdza źródło (strona, tabela, klucz z `docs/research/`). */
  note: z.string().min(1).max(500).exactOptional(),
});
export type Source = z.infer<typeof SourceSchema>;

const metaShape = {
  id: CatalogIdSchema,
  /** Nazwa po polsku (lista okuć, instrukcja). */
  name: z.string().min(1).max(200),
  maker: z.string().min(1).max(100),
  /** `true` tylko wtedy, gdy wszystkie liczby pozycji potwierdza dokumentacja producenta. */
  verified: z.boolean(),
  sources: z.array(SourceSchema).min(1),
  /** Uwagi dla użytkownika (np. co sprawdzić przed zakupem). */
  remarks: z.string().min(1).max(500).exactOptional(),
};

export const CatalogMetaSchema = z.strictObject(metaShape);
export type CatalogMeta = z.infer<typeof CatalogMetaSchema>;

const mm = z.number().positive().max(10_000);

export const BoardSchema = z.strictObject({
  ...metaShape,
  /** Oznaczenie serii w katalogu producenta, np. PerfectSense Premium Matt. */
  productLine: z.string().trim().min(1).max(100).exactOptional(),
  kind: z.enum(['chipboard', 'mdf', 'hdf', 'plywood']),
  decor: z.string().min(1).max(100),
  /** Grubość nominalna (kolumna „Gr”, dobór wariantów okuć). */
  tNom: z.number().positive().max(60),
  /** Grubość rzeczywista: geometria i wzory producentów (ADR 0003). */
  tAct: z.number().positive().max(60),
  /** Arkusz: L wzdłuż słojów × W (mm). */
  sheet: z.strictObject({ l: mm, w: mm }),
  /** Czy kierunek słojów ma znaczenie (dekor drewnopodobny). */
  grain: z.boolean(),
  /** Kod i przybliżony kolor dekoru do wyboru materiału oraz podglądu. */
  decorCode: z.string().min(1).max(40).exactOptional(),
  previewColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .exactOptional(),
  /** Czy obydwa lica mają równoważne wykończenie i można zamienić strony przy oklejaniu. */
  interchangeableFaces: z.boolean().exactOptional(),
  /** Masa powierzchniowa (kg/m²): waga frontów, skrzydeł i mebla. */
  kgM2: z.number().positive().max(100),
  /** Moduł sprężystości (N/mm²) do ugięcia półek; brak = płyta nie służy jako półka. */
  E: z.number().positive().max(20_000).exactOptional(),
});
export type Board = z.infer<typeof BoardSchema>;

export const GlassSchema = z.strictObject({
  ...metaShape,
  kind: z.enum(['mirror', 'glass']),
  t: mm,
  kgM2: z.number().positive(),
  edgeFinish: z.string().min(1),
  safety: z.string().min(1),
});
export type Glass = z.infer<typeof GlassSchema>;

/** Dane zakupowe zgodne ze źródłami pozycji; tekst zamiennika identyfikuje produkt u dostawcy. */
const purchaseCodes = {
  manufacturerCode: z.string().trim().min(1).max(100).exactOptional(),
  alternatives: z.array(z.string().trim().min(1).max(200)).min(1).exactOptional(),
};

/** Indeksy producenta zależne od długości sztangi. Kluczem jest długość w milimetrach. */
const stockCodes = z.record(z.string().regex(/^[1-9]\d*$/), z.string().trim().min(1).max(100)).exactOptional();

export const EdgeBandSchema = z.strictObject({
  ...metaShape,
  ...purchaseCodes,
  material: z.enum(['abs', 'pvc', 'pp', 'melamine']),
  decorCode: z.string().min(1).max(40).exactOptional(),
  decor: z.string().min(1).max(100),
  /** Szerokość taśmy (mm). */
  w: mm,
  /** Grubość (mm): wymiar do cięcia = gotowy − grubości obrzeży na przeciwległych krawędziach (ADR 0004). */
  t: z.number().positive().max(5),
});
export type EdgeBand = z.infer<typeof EdgeBandSchema>;

const itemShape = {
  ...metaShape,
  ...purchaseCodes,
  /** Jednostka w liście okuć. */
  unit: z.enum(['szt', 'mb', 'kpl']),
  /** Wielkość opakowania (zaokrąglanie ilości w liście zakupów). */
  pack: z.int().positive().exactOptional(),
};

/** Wkręt, konfirmat, gwóźdź. */
export const FastenerSchema = z.strictObject({
  ...itemShape,
  kind: z.literal('fastener'),
  fastener: z.enum(['screw', 'confirmat', 'nail']),
  /** Średnica × długość (mm). */
  d: z.number().positive().max(20),
  l: z.number().positive().max(200),
});
export type Fastener = z.infer<typeof FastenerSchema>;

export const HardwareItemSchema = z.discriminatedUnion('kind', [
  FastenerSchema,
  z.strictObject({
    ...itemShape,
    kind: z.literal('furnitureLeg'),
    section: z.enum(['round', 'square']),
    minHeight: mm,
    maxHeight: mm,
    shaftSize: mm,
    plateSize: mm,
    holePitch: mm,
    holeDia: mm,
  }),
  z.strictObject({ ...itemShape, kind: z.literal('camHousing'), minPanel: mm, axis: mm, boreDepth: mm, boreDia: mm }),
  z.strictObject({ ...itemShape, kind: z.literal('camBolt'), b: mm, pilotDia: mm, threadLength: mm, edgeDia: mm }),
  z.strictObject({ ...itemShape, kind: z.literal('woodDowel'), d: mm, l: mm }),
  z.strictObject({ ...itemShape, kind: z.literal('cap'), forItemId: CatalogIdSchema }),
  z.strictObject({ ...itemShape, kind: z.literal('bracket') }),
  z.strictObject({ ...itemShape, kind: z.literal('siteFixing') }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('moduleConnector'),
    holeDia: mm,
    minGrip: mm,
    maxGrip: mm,
  }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('shelfPin'),
    d: z.number().positive().max(20),
    /** Nośność jednej podpórki (kg) wg EN 16337. */
    loadKg: z.number().positive().max(200),
    /** Blokada przed podniesieniem półki. */
    lock: z.boolean(),
  }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('railProfile'),
    section: z.enum(['oval', 'round']),
    /** Przekrój w położeniu montażowym (mm): szerokość × wysokość; owalny stoi pionowo (np. 15 × 30), okrągły Ø × Ø. */
    w: z.number().positive().max(100),
    h: z.number().positive().max(100),
  }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('railSupport'),
    position: z.enum(['end', 'centre']),
    topGap: mm.exactOptional(),
  }),
  z.strictObject({ ...itemShape, kind: z.literal('slidingKit') }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('accessoryKit'),
    unit: z.literal('kpl'),
    manufacturerCode: z.string().min(1),
    minWidth: mm,
    maxWidth: mm,
    spec: z.discriminatedUnion('type', [
      z.strictObject({
        type: z.literal('lift'),
        headroom: mm,
        housingWidth: mm,
        housingDepth: mm,
        housingHeight: mm,
        raisedHeight: mm,
        loweredHeight: mm,
        handleLength: mm,
        reachFromHousing: mm,
        loadKg: mm,
      }),
      z.strictObject({
        type: z.enum(['shoeRack', 'trouserRack']),
        depth: mm,
        height: mm,
        minDepth: mm,
        extension: mm,
        firstFixing: mm,
        fixingPitch: mm,
        rodCount: z.int().positive().max(40).exactOptional(),
      }),
    ]),
  }),
  z.strictObject({ ...itemShape, kind: z.literal('drawerMountingFixings'), unit: z.literal('kpl') }),
  z.strictObject({ ...itemShape, kind: z.literal('drawerComponent') }),
  z.strictObject({ ...itemShape, kind: z.literal('hinge') }),
  z.strictObject({ ...itemShape, kind: z.literal('hingePlate') }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('frontPull'),
    spacing: mm,
    length: mm,
    width: mm,
    projection: mm,
    screwLength: mm.optional(),
    threadDepth: mm.optional(),
  }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('drawerRunnerPair'),
    unit: z.literal('kpl'),
    manufacturerCode: z.string().trim().min(1).max(100),
  }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('track'),
    position: z.enum(['top', 'bottom']),
    /** Długości handlowe (mm), z których tnie się tor. */
    stockLengths: z.array(z.int().positive()).min(1),
    stockCodes,
  }),
  z.strictObject({
    ...itemShape,
    kind: z.literal('profile'),
    role: z.enum(['handle', 'topRail', 'bottomRail', 'horizontalRail', 'divider', 'drawerInnerFront']),
    stockLengths: z.array(z.int().positive()).min(1).exactOptional(),
    stockCodes,
  }),
]);
export type HardwareItem = z.infer<typeof HardwareItemSchema>;
export type HardwareKind = HardwareItem['kind'];
export type AccessoryKit = Extract<HardwareItem, { kind: 'accessoryKit' }>;

/** Złącze doczołowe korpusu. M0: konfirmat; Minifix z kołkami dochodzi w M5. */
const ConfirmatSystemSchema = z.strictObject({
  ...metaShape,
  kind: z.literal('confirmat'),
  screwItemId: CatalogIdSchema,
  capItemId: CatalogIdSchema,
  /** Odległość pierwszego łącznika od końca styku (mm). */
  endOffset: mm,
  /** Największy odstęp między sąsiednimi łącznikami (mm). */
  maxPitch: mm,
  minPerJoint: z.int().min(1).max(10),
  /** Otwór w płycie przykładanej: na wylot, z pogłębieniem pod łeb. */
  faceHole: z.strictObject({ dia: mm, countersinkDia: mm }),
  /** Otwór w czole płyty, w osi grubości. */
  edgeHole: z.strictObject({ dia: mm, depth: mm }),
});
export const ConnectorSystemSchema = z.discriminatedUnion('kind', [
  ConfirmatSystemSchema,
  z.strictObject({
    ...metaShape,
    kind: z.literal('cam'),
    housingItemIds: z.array(CatalogIdSchema).min(1),
    boltItemId: CatalogIdSchema,
    dowelItemId: CatalogIdSchema,
    boltPilotDepth: mm,
    dowelFaceDepth: mm,
    dowelEdgeDepth: mm,
    pairSpan: mm,
  }),
]);
export type ConnectorSystem = z.infer<typeof ConnectorSystemSchema>;
export type ConfirmatSystem = Extract<ConnectorSystem, { kind: 'confirmat' }>;
export type CamSystem = Extract<ConnectorSystem, { kind: 'cam' }>;

/** Siatka otworów pod podpórki półek (System 32). */
export const ShelfPinSystemSchema = z.strictObject({
  ...metaShape,
  pinItemId: CatalogIdSchema,
  holeDia: mm,
  holeDepth: mm,
  /** Raster otworów (mm). */
  pitch: mm,
  /** Odległość rzędu otworów od przedniej krawędzi strefy użytkowej i od lica pleców (mm). */
  rowOffset: z.strictObject({ front: mm, back: mm }),
  pinsPerShelf: z.int().min(2).max(8),
});
export type ShelfPinSystem = z.infer<typeof ShelfPinSystemSchema>;

/** Drążek ubraniowy z mocowaniami. */
export const RailSystemSchema = z.strictObject({
  ...metaShape,
  profileItemId: CatalogIdSchema,
  endSupportItemId: CatalogIdSchema,
  centreSupportItemId: CatalogIdSchema,
  /** Oś drążka pod półką powyżej (mm). */
  axisBelowShelf: mm,
  /** Drążek = światło − naddatek (mm), zależnie od gniazd końcowych. */
  lengthAllowance: z.number().min(0).max(50),
  /** Największa projektowana rozpiętość między osiami sąsiednich podpór (mm). */
  maxSpanWithoutSupport: mm,
});
export type RailSystem = z.infer<typeof RailSystemSchema>;

/** Dane z rysunku prowadnicy bocznej. Geometria połączeń drewnianej skrzynki jest decyzją projektu. */
const drawerSystemBase = {
  ...metaShape,
  profileHeight: mm,
  minRearClearance: mm,
  maxLoadKg: z.number().positive().max(200),
};
const runnerVariant = { nl: z.int().positive(), itemId: CatalogIdSchema };
export const DrawerSystemDataSchema = z.union([
  z.strictObject({
    ...drawerSystemBase,
    metal: z.undefined().optional(),
    undermount: z.undefined().optional(),
    sideClearance: mm,
    sideTolerance: mm,
    variants: z.array(z.strictObject(runnerVariant)).min(1),
  }),
  z.strictObject({
    ...drawerSystemBase,
    undermount: z.undefined().optional(),
    metal: z.strictObject({
      heightClass: z.enum(['M', 'K']),
      backHeight: mm,
      minSlot: mm,
      externalMinSlot: mm,
      boardId: CatalogIdSchema,
      backBracket: CatalogIdSchema,
      frontBrackets: CatalogIdSchema,
      frontProfile: CatalogIdSchema,
      handle: CatalogIdSchema,
      runnerScrew: CatalogIdSchema,
      assemblyFixings: CatalogIdSchema,
    }),
    variants: z
      .array(z.strictObject({ ...runnerVariant, sides: CatalogIdSchema, screwOffsets: z.array(mm).min(2) }))
      .min(1),
  }),
  z.strictObject({
    ...drawerSystemBase,
    metal: z.undefined().optional(),
    undermount: z.strictObject({
      boardId: CatalogIdSchema,
      insideWidthDeduction: mm,
      widthTolerance: z.number().min(0).max(5),
      minInsideWidth: mm,
      maxSideThickness: mm,
      boxDepthDeduction: z.number().min(0).max(40),
      insetDepthExtra: z.number().min(0).max(50),
      bottomRecess: mm,
      minHeightAboveBottom: mm,
      topClearance: mm,
      screwLineAboveBottom: mm,
      minScrewLineAboveFloor: mm,
      runnerWidth: mm,
      railScrew: CatalogIdSchema,
      locks: CatalogIdSchema,
      lockFixings: CatalogIdSchema,
      catchInstruction: z.string().min(1),
      rearInstruction: z.string().min(1),
      rearPin: z.strictObject({ diameter: mm, depth: mm, inset: mm, aboveBottom: mm }).optional(),
    }),
    variants: z.array(z.strictObject({ ...runnerVariant, screwOffsets: z.array(mm).min(2) })).min(1),
  }),
]);
export type DrawerSystemData = z.infer<typeof DrawerSystemDataSchema>;

export interface DrawerDeriveInput {
  readonly placement?: 'internal' | 'external';
  /** Światło między płaszczyznami, na których opierają się prowadnice (po dystansach). */
  readonly openingWidth: number;
  /** Głębokość za wszystkimi przeszkodami, od płaszczyzny czoła skrzynki do wewnętrznego lica pleców. */
  readonly usableDepth: number;
  /** Wysokość przydzielona jednej szufladzie, łącznie z dnem i miejscem do chwytu. */
  readonly height: number;
  readonly sideThickness: number;
  readonly bottomThickness: number;
  readonly nl: number | 'auto';
  readonly precision: Precision;
}

export type DrawerDeriveResult =
  | {
      readonly ok: true;
      readonly nl: number;
      readonly runnerItemId: string;
      /** Szerokość rzeczywista po zaokrągleniu elementów do cięcia. */
      readonly boxWidth: number;
      readonly sideClearance: number;
      readonly sideHeight: number;
      readonly endWidth: number;
      readonly endLimits: { readonly min: number; readonly max: number };
      readonly bottomWidth: number;
      readonly bottomDepth: number;
      readonly metal?: {
        readonly sides: string;
        readonly frontLength: number;
        readonly screwOffsets: readonly number[];
      };
      readonly undermount?: { readonly boxDepth: number; readonly screwOffsets: readonly number[] };
    }
  | {
      readonly ok: false;
      readonly reason:
        | 'unknownSystem'
        | 'dimensions'
        | 'height'
        | 'length'
        | 'depth'
        | 'widthNarrow'
        | 'precision'
        | 'metalMaterials'
        | 'metalWidth'
        | 'undermountMaterials';
    }
  | {
      readonly ok: false;
      readonly reason: 'width';
      readonly runnerLength: number;
      readonly automaticLength?: number;
    };

export type DeriveDrawerSystem = (input: DrawerDeriveInput, system: DrawerSystemData) => DrawerDeriveResult;

/** Dane systemu drzwi przesuwnych; wzory (`derive`) są w TypeScript przy systemie (M1). */
export const SlidingDoorSystemDataSchema = z
  .strictObject({
    ...metaShape,
    /** Grubość płyty wypełnienia, dla której system jest przeznaczony (mm). */
    fillingT: mm,
    boardThicknesses: z.array(mm).min(1).exactOptional(),
    glassT: mm.exactOptional(),
    frame: z
      .strictObject({
        horizontalItemId: CatalogIdSchema,
        dividerItemId: CatalogIdSchema,
        boardWedgeItemId: CatalogIdSchema,
        glassWedgeItemId: CatalogIdSchema,
      })
      .exactOptional(),
    maxLeafKg: z.number().positive().max(200),
    /** Ostatni wariant liczby skrzydeł opisany w instrukcji producenta. */
    maxDocumentedLeaves: z.int().min(2).max(12).exactOptional(),
    /** Ile wypełnień może mieć jedno skrzydło (Gemini 18: jedno, z płyty). */
    maxFillingsPerLeaf: z.int().min(1).max(10),
    /** Czy wypełnienia z płyty się okleja. */
    fillingEdges: z.enum(['none', 'all']),
    /** Głębokość strefy torów od przedniej krawędzi korpusu (mm). */
    trackZone: mm,
    /** Część systemu nad korpusem (mm) — do montażu szafy na stojąco. */
    aboveCarcass: z.number().min(0).max(500),
    /** Jeden komplet na skrzydło w dotychczasowych systemach. */
    kitItemId: CatalogIdSchema.exactOptional(),
    /** Osobne pozycje handlowe, po jednej z każdej na skrzydło. */
    leafItemIds: z.array(CatalogIdSchema).min(1).exactOptional(),
    supportsSoftClose: z.boolean().exactOptional(),
    topTrackItemId: CatalogIdSchema,
    bottomTrackItemId: CatalogIdSchema,
    handleItemId: CatalogIdSchema,
    /** Kątownik przy dolnej krawędzi skrzydła, jeśli przewiduje go system. */
    bottomRail: z.strictObject({ itemId: CatalogIdSchema, widthDeduction: mm }).exactOptional(),
    /** Wkręty torów: pierwszy od końca, potem maks. co `pitchTop` (tor górny) / `pitchBottom` (dolny). */
    trackScrews: z
      .strictObject({ itemId: CatalogIdSchema, endOffset: mm, pitchTop: mm.min(1), pitchBottom: mm.min(1) })
      .exactOptional(),
  })
  .superRefine(({ kitItemId, leafItemIds, frame }, ctx) => {
    if ((!kitItemId && !leafItemIds) || (kitItemId && leafItemIds)) {
      ctx.addIssue({ code: 'custom', path: ['leafItemIds'], message: 'Podaj komplet albo osobne pozycje na skrzydło' });
    }
    if (frame && !kitItemId) {
      ctx.addIssue({ code: 'custom', path: ['kitItemId'], message: 'Skrzydło ramowe wymaga kompletu' });
    }
    if (leafItemIds && new Set(leafItemIds).size !== leafItemIds.length) {
      ctx.addIssue({ code: 'custom', path: ['leafItemIds'], message: 'Każda pozycja może wystąpić tylko raz' });
    }
  });
export type SlidingDoorSystemData = z.infer<typeof SlidingDoorSystemDataSchema>;

const hingeVariant = z.strictObject({
  itemId: CatalogIdSchema,
  offset: z.number(),
  doorProjection: mm,
  armProjection: mm,
});
export const HingeSystemSchema = z.strictObject({
  ...metaShape,
  variants: z.strictObject({ full: hingeVariant, half: hingeVariant, inset: hingeVariant }),
  angle: mm,
  minB: mm,
  maxB: mm,
  cupDepth: mm,
  cupFixing: z.strictObject({ spacing: mm, offset: mm }).exactOptional(),
  minT: mm,
  maxT: mm,
  plateInset: mm,
  sideAdjustment: mm,
  extraHingeWidth: mm.exactOptional(),
  minHingeSpread: mm.exactOptional(),
  plateId: CatalogIdSchema.exactOptional(),
  cupScrewId: CatalogIdSchema.exactOptional(),
  plateScrewId: CatalogIdSchema.exactOptional(),
  platePilotDepth: mm,
  flangeWidth: mm,
  armLength: mm,
  bands: z.array(z.strictObject({ height: mm, kg: mm, count: z.int().min(2) })).min(1),
});
export type HingeSystem = z.infer<typeof HingeSystemSchema>;

/** Wejście wzorów systemu przesuwnego: światło otworu i ustawienia frontu. */
export interface SlidingDeriveInput {
  /** Światło otworu: szerokość S i wysokość H (mm). */
  readonly s: number;
  readonly h: number;
  /** Liczba skrzydeł. */
  readonly n: number | 'auto';
  readonly softClose: boolean;
  readonly leaves?: readonly { readonly fillings: readonly Pick<Filling, 'kind' | 'height'>[] }[];
  /** Dokładność profilu hurtowni. Domyślnie 1 mm. */
  readonly precision?: Precision;
}

export interface SlidingTrack {
  readonly itemId: string;
  readonly position: 'top' | 'bottom';
  readonly length: number;
  /** Obwiednia profilu i odsunięcie jego przedniej krawędzi od frontu zabudowy (mm). */
  readonly section?: { readonly depth: number; readonly height: number; readonly frontOffset: number };
  /** Najkrótszy dostępny odcinek mieszczący cięcie. Brak, gdy żaden nie wystarcza. */
  readonly stockLength: number | undefined;
  readonly screwItemId?: string;
  /** Położenia wkrętów wzdłuż toru od lewego końca. Tor wierci się na miejscu. */
  readonly screws: readonly number[];
}

/** Wynik wzorów systemu przesuwnego. */
export interface FramedLeaf {
  /** Wymiary do zamówienia i odległość dolnej krawędzi od dołu gotowej ramy. */
  readonly sections: readonly { readonly width: number; readonly height: number; readonly y: number }[];
  readonly railLength: number;
  readonly dividerCentres: readonly number[];
  /** Przekroje z karty danego profilu. */
  readonly handleWidth: number;
  readonly handleDepth: number;
  readonly railHeight: number;
  readonly railDepth: number;
  readonly dividerHeight: number;
}

export interface SlidingDeriveResult {
  readonly n: number;
  readonly leafW: number;
  readonly leafH: number;
  /** Odległość od górnej krawędzi światła do góry ramiaka. */
  readonly topInset?: number;
  /** Odległość między płaszczyznami skrzydeł w sąsiednich kanałach. */
  readonly channelPitch?: number;
  /** Nominalna grubość płyty skrzydła; geometria formatki używa grubości rzeczywistej. */
  readonly leafT: number;
  /** Wariant domykacza, dla którego wyliczono wysokość skrzydła (jeśli włączony). */
  readonly softCloseName?: string;
  readonly channels: readonly number[];
  /** Zakres X każdego skrzydła w świetle otworu i tor (0 = tylny). */
  readonly leaves: readonly {
    readonly x0: number;
    readonly x1: number;
    readonly channel: number;
    readonly frame?: FramedLeaf;
  }[];
  /** Środki zakładek (X w świetle otworu), od lewej. */
  readonly overlapCentres: readonly number[];
  /** Wymiary wypełnienia z płyty (gotowe, mm). */
  readonly filling: { readonly h: number; readonly w: number };
  readonly bottomRail?: { readonly itemId: string; readonly length: number };
  /** Głębokość wyłączona z wnętrza: strefa torów i odstęp od wyposażenia. */
  readonly frontClearance: number;
  readonly aboveCarcass: number;
  readonly tracks: readonly SlidingTrack[];
}

export interface SlidingDeriveContext {
  readonly system: SlidingDoorSystemData;
  readonly trackStock: Readonly<Record<SlidingTrack['position'], readonly number[]>>;
}

/** System przesuwny = dane + wzory producenta. */
export interface SlidingDoorSystem extends SlidingDoorSystemData {
  /** Brak wyniku, gdy w świetle otworu nie mieści się zadany układ skrzydeł. */
  derive(input: SlidingDeriveInput, context: SlidingDeriveContext): SlidingDeriveResult | undefined;
}

/** Mocowanie mebla do ściany. */
export const WallFixingSchema = z.strictObject({
  ...metaShape,
  bracketItemId: CatalogIdSchema,
  perUnit: z.int().min(1).max(10),
  /** Kołki do ściany są w zestawie? (Zwykle nie — dobiera się je do rodzaju ściany.) */
  plugsIncluded: z.boolean(),
});
export type WallFixing = z.infer<typeof WallFixingSchema>;

/** Preset profilu hurtowni; projekt przechowuje jego edytowalną kopię. */
export const CuttingServicePresetSchema = z.strictObject({
  ...metaShape,
  profile: CuttingServiceProfileSchema,
});
export type CuttingServicePreset = z.infer<typeof CuttingServicePresetSchema>;

export const CATALOG_SECTIONS = [
  'boards',
  'glass',
  'edgeBands',
  'hardware',
  'connectors',
  'shelfPins',
  'rails',
  'drawerSystems',
  'hingeSystems',
  'slidingSystems',
  'wallFixings',
  'cuttingServices',
] as const;
export type CatalogSection = (typeof CATALOG_SECTIONS)[number];

export const CatalogDataBaseSchema = z.strictObject({
  /** Wersja katalogu (zapisywana w projekcie jako `catalogVersion`). */
  version: z.string().min(1).max(50),
  boards: z.array(BoardSchema),
  glass: z.array(GlassSchema).default([]),
  edgeBands: z.array(EdgeBandSchema),
  hardware: z.array(HardwareItemSchema),
  connectors: z.array(ConnectorSystemSchema),
  shelfPins: z.array(ShelfPinSystemSchema),
  rails: z.array(RailSystemSchema),
  drawerSystems: z.array(DrawerSystemDataSchema),
  hingeSystems: z.array(HingeSystemSchema).default([]),
  slidingSystems: z.array(SlidingDoorSystemDataSchema),
  wallFixings: z.array(WallFixingSchema),
  cuttingServices: z.array(CuttingServicePresetSchema),
});
export type CatalogData = z.infer<typeof CatalogDataBaseSchema>;

/** Katalog wstrzykiwany do silnika: dane + wyszukiwanie po id. */
export interface Catalog {
  readonly version: string;
  readonly data: CatalogData;
  /** Dowolna pozycja po id (id są unikalne w całym katalogu). */
  find(id: string): { readonly section: CatalogSection; readonly entry: CatalogMeta } | undefined;
  board(id: string): Board | undefined;
  glass(id: string): Glass | undefined;
  edgeBand(id: string): EdgeBand | undefined;
  item(id: string): HardwareItem | undefined;
  connector(id: string): ConnectorSystem | undefined;
  shelfPinSystem(id: string): ShelfPinSystem | undefined;
  hingeSystem(id: string): HingeSystem | undefined;
  rail(id: string): RailSystem | undefined;
  drawerSystem(id: string): DrawerSystemData | undefined;
  deriveDrawerSystem(id: string, input: DrawerDeriveInput): DrawerDeriveResult;
  slidingSystem(id: string): SlidingDoorSystemData | undefined;
  /** Brak wyniku oznacza nieznany system, brak wzoru w katalogu albo niewykonalne wymiary. */
  deriveSlidingSystem(id: string, input: SlidingDeriveInput): SlidingDeriveResult | undefined;
  wallFixing(id: string): WallFixing | undefined;
  cuttingService(id: string): CuttingServicePreset | undefined;
  /** Identyfikatory pozycji z `verified: false`, posortowane. */
  unverified(): string[];
}
