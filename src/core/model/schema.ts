/**
 * Model projektu (ADR 0002) przechowuje wybory użytkownika. Silnik wylicza formatki i ilości okuć.
 * Schematy zod są źródłem prawdy dla typów, pliku zapisu, linku udostępniania i komend edycji.
 *
 * Konwencje:
 * - Wymiary w mm. Wymiary zewnętrzne mebla to pełne milimetry (wejście użytkownika).
 * - `Size` to rozmiar stały (`{ mm }`) albo udział w pozostałym miejscu (`{ flex }`); rozwiązuje go silnik układu.
 * - Dzieci podziału są uporządkowane rosnąco wzdłuż osi: `x` od lewej do prawej, `y` od dołu do góry.
 * - Identyfikatory nadaje alokator `nextId` (`ids.ts`); węzeł zachowuje ID przy podziale (ID oznacza obszar).
 * - Granice liczbowe w schemacie chronią silnik przed absurdalnymi danymi; reguły domenowe (np. maks. szerokość
 *   bryły, ugięcie półki) są diagnostykami walidacji, nie błędami schematu.
 */
import { z } from 'zod';
import { CuttingServiceProfileSchema } from './cuttingService';
import { IdSchema, numericIdValue } from './ids';

export const SCHEMA_VERSION = 5;

export const DiagnosticFingerprintSchema = z.string().min(1);

/** Identyfikator pozycji katalogu (płyty, obrzeża, systemu okuć), np. `sevroll-gemini-18`. */
export const CatalogIdSchema = z
  .string()
  .max(100)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, 'Identyfikator katalogu: litery, cyfry, „.”, „_” i „-”');

/** Klucz formatki: ścieżka stabilnych ID i rola, np. `n1/n2.n3/side:L` (plan, „Identyfikatory i etykiety”). */
export const PartKeySchema = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9_-]+(?:[/.:][A-Za-z0-9_-]+)*$/, 'Klucz formatki: segmenty ID rozdzielone „/”, „.” lub „:”');

/** Górne granice w schemacie: wymiar (mm), waga rozmiaru flex, liczba mebli i frontów mebla. */
export const MAX_MM = 12_000;
export const MIN_UNIT_HEIGHT = 100;
export const MAX_UNIT_HEIGHT = 3500;
export const MAX_FLEX = 1000;
export const MAX_UNITS = 50;
export const MAX_FRONTS = 20;
export const MAX_BODIES = 10;
export const MAX_TIERS = 3;

export const SizeSchema = z.union([
  z.strictObject({ mm: z.number().positive().max(MAX_MM) }),
  z.strictObject({ flex: z.number().positive().max(MAX_FLEX) }),
]);
export type Size = z.infer<typeof SizeSchema>;

export const DimsSchema = z.strictObject({
  /** Szerokość zewnętrzna (X). */
  w: z.int().min(100).max(MAX_MM),
  /** Wysokość zewnętrzna (Y), od podłogi. */
  h: z.int().min(MIN_UNIT_HEIGHT).max(MAX_UNIT_HEIGHT),
  /** Głębokość zewnętrzna (Z). */
  d: z.int().min(100).max(1500),
});
export type Dims = z.infer<typeof DimsSchema>;

/** Pomiary z gotowej posadzki w płaszczyźnie torów; początek na dole przy lewej i tylnej ścianie. */
export const NicheSchema = z.strictObject({
  /** Szerokość mierzona u góry, w środku i u dołu. */
  w: z.tuple([z.int().positive(), z.int().positive(), z.int().positive()]),
  /** Wysokość mierzona przy lewej ścianie, w środku i przy prawej ścianie. */
  h: z.tuple([z.int().positive(), z.int().positive(), z.int().positive()]),
  d: z.int().positive(),
  /** Odchyłka ścian od pionu na całej wysokości (mm, + = wnęka rozszerza się ku górze). */
  plumb: z.strictObject({ l: z.number().exactOptional(), r: z.number().exactOptional() }).exactOptional(),
  /** Luz montażowy: po bokach i u góry. */
  clearance: z.strictObject({ side: z.number().min(0).max(100), top: z.number().min(0).max(100) }).exactOptional(),
  scribeAllowance: z.int().min(0).max(100).exactOptional(),
  topTrack: z.enum(['ceiling', 'header']).exactOptional(),
  /** Nazwy dobranych mocowań budowlanych dla podłoża w miejscu realizacji. */
  floorFixing: z.string().trim().min(1).max(160).exactOptional(),
  ceilingFixing: z.string().trim().min(1).max(160).exactOptional(),
  /** Obwiednia przeszkody wraz z wymaganym prześwitem serwisowym, w osiach wnęki. */
  obstacles: z
    .array(
      z.strictObject({
        id: z.int().positive(),
        name: z.string().trim().min(1).max(80),
        x: z.number().min(-1000).max(MAX_MM),
        y: z.number().min(0).max(6000),
        z: z.number().min(0).max(3000),
        w: z.number().positive().max(MAX_MM),
        h: z.number().positive().max(6000),
        d: z.number().positive().max(3000),
      }),
    )
    .max(50)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
      'Przeszkody muszą mieć odrębne identyfikatory.',
    )
    .exactOptional(),
});
export type Niche = z.infer<typeof NicheSchema>;

/**
 * Ustawienia konstrukcji nadpisujące wartości domyślne typu mebla (scalane przez silnik w kroku `normalize`).
 * Brak pola = wartość domyślna typu.
 */
export const ConstructionSchema = z.strictObject({
  assembly: z
    .strictObject({
      mode: z.enum(['tilt', 'upright']),
      leftSpace: z.int().min(0).max(12000).exactOptional(),
      rightSpace: z.int().min(0).max(12000).exactOptional(),
      frontSpace: z.int().min(0).max(12000).exactOptional(),
      rearSpace: z.int().min(0).max(12000).exactOptional(),
      rearWorkingDepth: z.int().positive().max(12000).exactOptional(),
      toolSpace: z.int().positive().max(1000).exactOptional(),
      anchorSpace: z.int().positive().max(1000).exactOptional(),
      supportHeight: z.int().min(0).max(1000).exactOptional(),
      liftOverhead: z.int().min(0).max(3000).exactOptional(),
      siteReady: z.boolean().exactOptional(),
    })
    .exactOptional(),
  /** Wieniec górny między bokami albo nakładany na boki. */
  top: z.enum(['between', 'over']).exactOptional(),
  bottom: z.enum(['between', 'over']).exactOptional(),
  back: z
    .strictObject({
      kind: z.enum(['groove', 'nailed', 'none']),
      /** Wpust: szerokość, głębokość i odległość od tylnej krawędzi (mm). */
      groove: z
        .strictObject({
          w: z.number().positive().max(20),
          d: z.number().positive().max(15),
          inset: z.number().min(0).max(50),
        })
        .exactOptional(),
    })
    .exactOptional(),
  base: z
    .strictObject({
      kind: z.enum(['plinth', 'legs', 'none']),
      /** Wysokość cokołu lub nóżek (mm). */
      h: z.number().min(0).max(300).exactOptional(),
      /** Cofnięcie listwy cokołowej od przodu (mm). */
      setback: z.number().min(0).max(150).exactOptional(),
      legSystemId: CatalogIdSchema.exactOptional(),
    })
    .exactOptional(),
  connector: z.strictObject({ systemId: CatalogIdSchema, autoSwitch: z.boolean() }).exactOptional(),
  edgePolicyId: CatalogIdSchema.exactOptional(),
  /** Szczeliny frontów uchylnych: zewnętrzna i między frontami (mm). */
  frontGaps: z.strictObject({ outer: z.number().min(0).max(10), between: z.number().min(0).max(10) }).exactOptional(),
  wallFixing: z.boolean().exactOptional(),
  /** Potwierdzone dla miejsca instalacji usztywnienie i zabezpieczenie szafy z drzwiami od tyłu. */
  twoSidedMounting: z.string().trim().min(1).max(500).exactOptional(),
});
export type Construction = z.infer<typeof ConstructionSchema>;

/** Materiały mebla (ID z katalogu). Brak pola opcjonalnego = materiał korpusu / obrzeże cienkie. */
export const MaterialsSchema = z.strictObject({
  carcass: CatalogIdSchema,
  back: CatalogIdSchema,
  /** Obrzeże krawędzi korpusu i półek (np. ABS 22×0,8). */
  edgeThin: CatalogIdSchema,
  shelves: CatalogIdSchema.exactOptional(),
  fronts: CatalogIdSchema.exactOptional(),
  drawerBox: CatalogIdSchema.exactOptional(),
  /** Obrzeże frontów (np. ABS 22×2). */
  edgeThick: CatalogIdSchema.exactOptional(),
});
export type Materials = z.infer<typeof MaterialsSchema>;

export const DividerKindSchema = z.enum(['partition', 'fixedShelf', 'adjShelf', 'virtual']);
export type DividerKind = z.infer<typeof DividerKindSchema>;

/** Dozwolone rodzaje dzielników dla osi podziału: pionowe przegrody dzielą wzdłuż X, półki wzdłuż Y. */
export const DIVIDER_KINDS_BY_AXIS = {
  x: ['partition', 'virtual'],
  y: ['fixedShelf', 'adjShelf', 'virtual'],
} as const satisfies Record<'x' | 'y', readonly DividerKind[]>;

export function dividerKindAllowed(axis: 'x' | 'y', kind: DividerKind): boolean {
  return (DIVIDER_KINDS_BY_AXIS[axis] as readonly DividerKind[]).includes(kind);
}

/** Przegroda przypięta do środka zakładki skrzydeł (tylko w głównym podziale kolumn poziomu bryły). */
export const AnchorSchema = z.strictObject({
  to: z.literal('slidingOverlap'),
  /** Numer zakładki od lewej (0 = między skrzydłem 1 i 2). */
  index: z.int().min(0).max(10),
});
export type Anchor = z.infer<typeof AnchorSchema>;

export const DividerSchema = z.strictObject({
  id: IdSchema,
  kind: DividerKindSchema,
  /** Płyta inna niż domyślna dla roli (np. półka 25 mm). */
  boardId: CatalogIdSchema.exactOptional(),
  /** Cofnięcie od przodu strefy użytkowej (mm). */
  setback: z.number().min(0).max(300).exactOptional(),
  anchor: AnchorSchema.exactOptional(),
});
export type Divider = z.infer<typeof DividerSchema>;

export const RailInsertSchema = z.strictObject({
  kind: z.literal('rail'),
  id: IdSchema,
  systemId: CatalogIdSchema,
  /** Oś drążka pod półką powyżej (mm); brak = wartość systemu. */
  axisBelowTop: z.number().min(20).max(200).exactOptional(),
  /** Brak oznacza jeden drążek na środku głębokości komory. */
  arrangement: z.enum(['frontBack', 'upperLower', 'both']).exactOptional(),
  /** Głębokość jednego rzędu ubrań na wieszakach (mm). */
  garmentDepth: z.number().min(1).max(6000).exactOptional(),
  /** Potrzebna wysokość pod drążkiem, do dołu najdłuższego ubrania (mm). */
  garmentHeight: z.number().min(1).max(6000).exactOptional(),
});
export type RailInsert = z.infer<typeof RailInsertSchema>;

export const DrawerItemSchema = z.strictObject({
  id: IdSchema,
  height: SizeSchema,
  heightClass: z.string().min(1).max(20).exactOptional(),
});

export const DrawersInsertSchema = z.strictObject({
  kind: z.literal('drawers'),
  id: IdSchema,
  placement: z.enum(['internal', 'external']),
  systemId: CatalogIdSchema,
  /** Długość nominalna prowadnicy (mm) albo dobór automatyczny. */
  nl: z.union([z.int().min(200).max(800), z.literal('auto')]),
  items: z.array(DrawerItemSchema).min(1).max(12),
  /** Listwy dystansowe: automatycznie albo zadana grubość (mm). */
  spacer: z.union([z.literal('auto'), z.number().min(0).max(100)]),
});

export const AccessoryInsertSchema = z.strictObject({
  kind: z.enum(['trouserRack', 'lift', 'shoeRack']),
  id: IdSchema,
  systemId: CatalogIdSchema,
  params: z.record(z.string().min(1).max(40), z.number()).exactOptional(),
});

export const InsertSchema = z.discriminatedUnion('kind', [
  RailInsertSchema,
  DrawersInsertSchema,
  AccessoryInsertSchema,
]);
export type Insert = z.infer<typeof InsertSchema>;

export interface CellNode {
  kind: 'cell';
  id: string;
  insert?: Insert;
}

export interface SplitNode {
  kind: 'split';
  id: string;
  axis: 'x' | 'y';
  /** Co najmniej 2 dzieci, uporządkowane rosnąco wzdłuż osi. */
  children: LayoutNode[];
  /** Rozmiar każdego dziecka (`sizes.length === children.length`). */
  sizes: Size[];
  /** Dzielnik między dzieckiem `i` i `i + 1` (`dividers.length === children.length − 1`). */
  dividers: Divider[];
}

/** Drzewo podziałów gilotynowych: każdy dzielnik przecina cały obszar rodzica (ADR 0002). */
export type LayoutNode = SplitNode | CellNode;

export const CellNodeSchema = z.strictObject({
  kind: z.literal('cell'),
  id: IdSchema,
  insert: InsertSchema.exactOptional(),
});

export const SplitNodeSchema = z.strictObject({
  kind: z.literal('split'),
  id: IdSchema,
  axis: z.enum(['x', 'y']),
  get children(): z.ZodArray<z.ZodType<LayoutNode>> {
    return z.array(LayoutNodeSchema).min(2).max(20);
  },
  sizes: z.array(SizeSchema),
  dividers: z.array(DividerSchema),
});

export const LayoutNodeSchema: z.ZodType<LayoutNode> = z.discriminatedUnion('kind', [SplitNodeSchema, CellNodeSchema]);

/** Poziom bryły: korpus główny (indeks 0) i ewentualna nadstawka (od dołu do góry). */
export const TierSchema = z.strictObject({
  id: IdSchema,
  height: SizeSchema,
  /** Usunięcie tej nadstawki obniża mebel o jej aktualną wysokość. W starszych plikach wysokość mebla pozostaje stała. */
  addedHeightMode: z.literal('grow').exactOptional(),
  interior: LayoutNodeSchema,
});
export type Tier = z.infer<typeof TierSchema>;

/** Bryła (osobny korpus); bryły mebla są uporządkowane od lewej do prawej. */
export const BodySchema = z.strictObject({
  id: IdSchema,
  width: SizeSchema,
  tiers: z.array(TierSchema).min(1).max(MAX_TIERS),
});
export type Body = z.infer<typeof BodySchema>;

export const FillingSchema = z.strictObject({
  id: IdSchema,
  height: SizeSchema,
  kind: z.enum(['board', 'mirror', 'glass']),
  /** Płyta albo szkło/lustro z katalogu; brak = materiał frontów mebla lub domyślny dla rodzaju. */
  materialId: CatalogIdSchema.exactOptional(),
});
export type Filling = z.infer<typeof FillingSchema>;

/** Skrzydło `i` (od lewej). Pusta lista wypełnień = jedno wypełnienie z płyty frontów. */
export const LeafSchema = z.strictObject({
  fillings: z.array(FillingSchema).max(10),
});

export const SlidingFrontSchema = z.strictObject({
  kind: z.literal('sliding'),
  id: IdSchema,
  systemId: CatalogIdSchema,
  /** `inCarcass` — skrzydła między bokami jednej bryły; `niche` — tory na suficie/blendzie i podłodze (M7). */
  mount: z.enum(['inCarcass', 'niche']),
  /** Poziom bryły, którego otwór zamykają drzwi (wymagany przy `inCarcass`). */
  tierId: IdSchema.exactOptional(),
  /** Strona korpusu; brak pola w zapisanym projekcie oznacza przód. */
  side: z.enum(['front', 'rear']).exactOptional(),
  leafCount: z.union([z.int().min(2).max(8), z.literal('auto')]),
  softClose: z.boolean(),
  leaves: z.array(LeafSchema).max(8),
});
export type SlidingFront = z.infer<typeof SlidingFrontSchema>;
export type SlidingFrontSide = NonNullable<SlidingFront['side']>;

/** Drzwi uchylne przypisane do komory lub poddrzewa wnętrza. */
export const HingedFrontSchema = z.strictObject({
  kind: z.literal('hinged'),
  id: IdSchema,
  /** Węzeł układu, który zakrywa front. */
  covers: IdSchema,
  leaves: z.union([z.literal(1), z.literal(2)]),
  hingeSide: z.enum(['L', 'R']).exactOptional(),
  style: z.enum(['overlay', 'inset']),
  hingeSystemId: CatalogIdSchema,
  handleId: CatalogIdSchema.exactOptional(),
  boardId: CatalogIdSchema.exactOptional(),
});
export type HingedFront = z.infer<typeof HingedFrontSchema>;

export const FrontSchema = z.discriminatedUnion('kind', [SlidingFrontSchema, HingedFrontSchema]);
export type Front = z.infer<typeof FrontSchema>;

export const PanelEdgeSchema = z.enum(['D1', 'D2', 'S1', 'S2']);

/** Nadpisanie formatki: płyta, kierunek słojów i obrzeża krawędzi (`null` = bez obrzeża). */
export const PartOverrideSchema = z.strictObject({
  boardId: CatalogIdSchema.exactOptional(),
  /** Czy długość formatki musi przebiegać wzdłuż arkusza. Brak = zgodnie z płytą. */
  grain: z.boolean().exactOptional(),
  edges: z
    .strictObject({
      D1: CatalogIdSchema.nullable().exactOptional(),
      D2: CatalogIdSchema.nullable().exactOptional(),
      S1: CatalogIdSchema.nullable().exactOptional(),
      S2: CatalogIdSchema.nullable().exactOptional(),
    })
    .exactOptional(),
});
export type PartOverride = z.infer<typeof PartOverrideSchema>;

export const UnitTypeSchema = z.enum(['wardrobe', 'builtIn', 'shelving', 'chest', 'tvUnit']);
export type UnitType = z.infer<typeof UnitTypeSchema>;

export const FurnitureUnitSchema = z.strictObject({
  id: IdSchema,
  /** Kod mebla w etykietach (`SZ1`, `RG1`, `KM1`, `RTV1`), nadawany raz. */
  code: z.string().regex(/^[A-Z]{2,4}[1-9]\d{0,2}$/, 'Kod mebla: 2–4 wielkie litery i numer, np. SZ1'),
  type: UnitTypeSchema,
  /** Wymiary zewnętrzne; przy szafie wnękowej wynikają z pomiarów wnęki. */
  dims: DimsSchema,
  niche: NicheSchema.exactOptional(),
  construction: ConstructionSchema,
  materials: MaterialsSchema,
  bodies: z.array(BodySchema).min(1).max(MAX_BODIES),
  fronts: z.array(FrontSchema).max(MAX_FRONTS),
  overrides: z.record(PartKeySchema, PartOverrideSchema).exactOptional(),
});
export type FurnitureUnit = z.infer<typeof FurnitureUnitSchema>;

/** Maksymalna głębokość drzewa podziałów (ochrona przed uszkodzonymi plikami). */
export const MAX_LAYOUT_DEPTH = 12;

const ProjectBaseSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: IdSchema,
  name: z.string().min(1).max(200),
  /** Wersja katalogu, z którą projekt był ostatnio budowany. */
  catalogVersion: z.string().min(1).max(50),
  /** Edytowalna kopia profilu hurtowni (ADR 0004). */
  cuttingService: CuttingServiceProfileSchema,
  /** Pole historyczne zachowane dla zgodności z zapisanymi projektami. */
  priceListId: CatalogIdSchema.exactOptional(),
  room: z.strictObject({ ceilingH: z.int().min(1500).max(6000).exactOptional() }).exactOptional(),
  units: z.array(FurnitureUnitSchema).max(MAX_UNITS),
  /** Akceptacje konkretnych wystąpień ostrzeżeń i informacji. */
  acceptedDiagnostics: z.array(DiagnosticFingerprintSchema).exactOptional(),
  /** Licznik alokatora ID: każdy identyfikator `n<k>` w projekcie ma `k < nextId`. */
  nextId: z.int().min(1),
});

type ProjectBase = z.infer<typeof ProjectBaseSchema>;
type Path = (string | number)[];
interface IssueSink {
  add(path: Path, message: string): void;
}

/** Sprawdza spójność, której nie da się wyrazić kształtem: unikalność ID, liczności, odwołania, kotwice. */
function checkProjectInvariants(project: ProjectBase, sink: IssueSink): void {
  const seen = new Map<string, string>();
  const claimId = (id: string, path: Path) => {
    const at = formatIssuePath(path);
    const first = seen.get(id);
    if (first !== undefined) {
      sink.add([...path, 'id'], `Identyfikator „${id}” powtarza się (pierwsze użycie: ${first})`);
      return;
    }
    seen.set(id, at);
    const k = numericIdValue(id);
    if (k !== null && k >= project.nextId) {
      sink.add([...path, 'id'], `Identyfikator „${id}” nie jest mniejszy od nextId (${project.nextId})`);
    }
  };

  const codes = new Set<string>();
  project.units.forEach((unit, ui) => {
    const up: Path = ['units', ui];
    claimId(unit.id, up);
    if (codes.has(unit.code)) sink.add([...up, 'code'], `Kod mebla „${unit.code}” powtarza się`);
    codes.add(unit.code);

    const nodeIds = new Set<string>();
    const tierIds = new Set<string>();
    unit.bodies.forEach((body, bi) => {
      const bp: Path = [...up, 'bodies', bi];
      claimId(body.id, bp);
      body.tiers.forEach((tier, ti) => {
        const tp: Path = [...bp, 'tiers', ti];
        claimId(tier.id, tp);
        tierIds.add(tier.id);
        checkNode(tier.interior, [...tp, 'interior'], 1, true);
      });
    });

    function checkNode(node: LayoutNode, path: Path, depth: number, isTierRoot: boolean): void {
      claimId(node.id, path);
      nodeIds.add(node.id);
      if (depth > MAX_LAYOUT_DEPTH) {
        sink.add(path, `Drzewo podziałów jest zbyt głębokie (maks. ${MAX_LAYOUT_DEPTH} poziomów)`);
        return;
      }
      if (node.kind === 'cell') {
        if (node.insert) {
          claimId(node.insert.id, [...path, 'insert']);
          if (node.insert.kind === 'drawers') {
            node.insert.items.forEach((item, ii) => {
              claimId(item.id, [...path, 'insert', 'items', ii]);
            });
          }
        }
        return;
      }
      const n = node.children.length;
      if (node.sizes.length !== n) {
        sink.add([...path, 'sizes'], `Liczba rozmiarów (${node.sizes.length}) różni się od liczby dzieci (${n})`);
      }
      if (node.dividers.length !== n - 1) {
        sink.add([...path, 'dividers'], `Liczba dzielników (${node.dividers.length}) musi wynosić ${n - 1}`);
      }
      const anchors = new Set<number>();
      node.dividers.forEach((divider, di) => {
        const dp: Path = [...path, 'dividers', di];
        claimId(divider.id, dp);
        if (!dividerKindAllowed(node.axis, divider.kind)) {
          sink.add([...dp, 'kind'], `Dzielnik „${divider.kind}” nie pasuje do podziału wzdłuż osi ${node.axis}`);
        }
        if (divider.anchor) {
          if (!isTierRoot || node.axis !== 'x' || divider.kind !== 'partition') {
            sink.add(
              [...dp, 'anchor'],
              'Kotwica zakładki jest dozwolona tylko dla przegrody w głównym podziale kolumn poziomu bryły',
            );
          }
          if (anchors.has(divider.anchor.index)) {
            sink.add([...dp, 'anchor', 'index'], `Zakładka ${divider.anchor.index} ma już przypiętą przegrodę`);
          }
          anchors.add(divider.anchor.index);
        }
      });
      node.children.forEach((child, ci) => {
        checkNode(child, [...path, 'children', ci], depth + 1, false);
      });
    }

    const slidingSidesByTier = new Set<string>();
    unit.fronts.forEach((front, fi) => {
      const fp: Path = [...up, 'fronts', fi];
      claimId(front.id, fp);
      if (front.kind === 'sliding') {
        if (
          front.side === 'rear' &&
          (front.mount !== 'inCarcass' || unit.type !== 'wardrobe' || unit.construction.back?.kind !== 'none')
        ) {
          sink.add([...fp, 'side'], 'Drzwi z tyłu wymagają szafy wolnostojącej bez pleców');
        }
        if (front.mount === 'inCarcass') {
          const opening = `${front.tierId}/${front.side ?? 'front'}`;
          if (front.tierId === undefined) {
            sink.add([...fp, 'tierId'], 'Drzwi przesuwne w korpusie muszą wskazywać poziom bryły (tierId)');
          } else if (!tierIds.has(front.tierId)) {
            sink.add([...fp, 'tierId'], `Poziom „${front.tierId}” nie istnieje w tym meblu`);
          } else if (slidingSidesByTier.has(opening)) {
            sink.add([...fp, 'tierId'], `Poziom „${front.tierId}” ma już drzwi przesuwne po tej stronie`);
          } else {
            slidingSidesByTier.add(opening);
          }
        } else if (front.tierId !== undefined) {
          sink.add([...fp, 'tierId'], 'Drzwi przesuwne we wnęce nie wskazują poziomu bryły');
        }
        front.leaves.forEach((leaf, li) => {
          leaf.fillings.forEach((filling, fli) => {
            claimId(filling.id, [...fp, 'leaves', li, 'fillings', fli]);
          });
        });
      } else if (!nodeIds.has(front.covers)) {
        sink.add([...fp, 'covers'], `Węzeł „${front.covers}” nie istnieje w tym meblu`);
      }
    });
  });
}

export const ProjectSchema = ProjectBaseSchema.superRefine((project, ctx) => {
  checkProjectInvariants(project, {
    add: (path, message) => ctx.addIssue({ code: 'custom', path, message, input: project }),
  });
});
export type Project = z.infer<typeof ProjectSchema>;

/** Ścieżka błędu w czytelnej postaci, np. `units[0].bodies[0].tiers[0].interior.sizes`. */
export function formatIssuePath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const segment of path) {
    if (typeof segment === 'number') out += `[${segment}]`;
    else out += out === '' ? String(segment) : `.${String(segment)}`;
  }
  return out;
}
