# Projekt 04 — silnik dziedzinowy (src/core)

> Projekt architektury rdzenia: konwencje, model danych, potok build(), walidacja, planer montażu, ID, liczby, testy. Część 2 to rewizja kolejności prac (szafa przesuwna jako pierwsza).
>
> Raport źródłowy w języku angielskim, przygotowany podczas researchu 2026-12-04 (agent badawczy, WebSearch/WebFetch).
> Polskie streszczenie i decyzje: `docs/plan-wdrozenia.md` (załączniki A–C) oraz `docs/adr/`.
> Propozycje kalkulacji cen w tym raporcie są archiwalne. [Aktualny zakres](../PROJECT_STATE.md) obejmuje zestawienia ilościowe.
> Wartości oznaczone [!], [?] lub UNVERIFIED wymagają weryfikacji przed użyciem w produkcji (flaga `verified: false` w katalogu).

---

I have the full research summary, and the target directory is confirmed empty. Nothing in the design hinged on an open external fact, so I made no web checks. The design follows.

# Core engine design: `src/core` (pure TypeScript, no React, DOM or three.js)

## 1. Coordinates and naming

- **Units:** millimetres. **World axes** follow three.js (right-handed, Y up): +X runs left to right, +Y up, +Z toward the front. Each unit has its own frame with the origin at the left-bottom-back corner of its outer box. For a built-in, the origin is at the back wall of the niche. All coordinates are therefore ≥ 0 and the front plane is z = D.
- **Panel frame (right-handed):**
  - x runs from 0 to L along the grain, y from 0 to W, z from 0 to T.
  - **Face A is at z = T** and face B at z = 0.
  - **D1** (y = 0) and **D2** (y = W) run along L. **S1** (x = 0) and **S2** (x = L) run along W.
  - The **reference corner** ("narożnik 0") is where S1 meets D1 on face A. L is always the first cut-list dimension ("Długość wzdłuż słojów").
- **Role rules** live in one table, `engine/parts/roles.ts`, and are never set per instance:
  - **L** is the role's design grain axis: vertical for sides, partitions and doors; horizontal for tops, shelves and drawer fronts. This holds even for plain (uni) decors, so frames never flip when dimensions change.
  - **D1** is the visible long edge: the front edge of carcass parts, the hinge edge of doors, the bottom edge of drawer fronts and plinths.
  - **Face A** carries the hidden or primary machining: the interior face of sides, top and bottom; the inner face of doors; the −X face of partitions; the underside of shelves.
  - x follows from x = y × z. So the left side (BL) has S1 at the top and the right side (BP) has it at the bottom. Frames are never mirrored.
- **Placement:** `{ o: Vec3; ax: Axis6; ay: Axis6 }`, where `Axis6` is '+X' | '-X' | …, and the z axis = ax × ay. These are exact signed permutations, with no floating-point rotations. `geometry/panelFrame.ts → frameFromBox(role, aabb)` is the only constructor.
- **Machining**, in panel coordinates:
  - `Hole { face: 'A'|'B'|'D1'|'D2'|'S1'|'S2'; x; y; z /*entry centre*/; dia; depth: number|'through'; cb?: {dia; depth}; purpose; by: 'service'|'diy' }`
  - `Groove { face; along: 'x'|'y'; offset /*near wall from D1 or S1*/; width; depth; from?; to? }`
- **Unambiguous for DIY:** every drilling sheet says *"Krawędź D1 do siebie, S1 po lewej → strona do góry = A"*.
  - A blank panel looks the same after any 180° turn about x, y or z that keeps its edge-banding pattern. So wherever two edges can't be told apart, either choice is correct.
  - Once the cutting service has drilled hinge cups or cut the back groove, the sheet uses that feature as the orientation key.
  - The face A view is canonical, with (0,0) at the bottom left. The face B view is mirrored. Edge views give z as the distance from face A.
- **CNC (machine) export:** frames are right-handed with z measured up from face B, the same as HOMAG woodWOP's MPR format. Export is therefore a 0° or 180° rotation about z. Face-B machining becomes a second program via (x, W − y, T − z).

## 2. Data model

The persisted model stores only what the user chose, never derived data. zod schemas are the source of truth. Each project has a `schemaVersion` and a chain of migrations.

```ts
interface Project { schemaVersion: 1; id: string; name: string; catalogVersion: string;
  cuttingServiceId: string; priceListId?: string; room?: { ceilingH?: number };
  units: FurnitureUnit[]; nextId: number }               // deterministic id allocator: 'n17'
interface FurnitureUnit {
  id: string; code: string;                              // 'SZ1','RG1','KM1','RTV1', set once
  type: 'wardrobe' | 'builtIn' | 'shelving' | 'chest' | 'tvUnit';
  dims: { w: number; h: number; d: number };             // outer; builtIn: derived from niche
  niche?: { w: [top: number, mid: number, bot: number]; h: [l: number, mid: number, r: number]; d: number;
            plumb?: { l?: number; r?: number }; clearance?: { side: number; top: number } };
  construction: Partial<ConstructionSettings>;           // merged over type defaults
  materials: { carcass: string; shelves?: string; fronts: string; back: string; drawerBox?: string;
               edgeThin: string; edgeThick: string };    // catalog ids
  bodies: Body[];                                        // separate carcasses, left→right
  fronts: FrontSpec[];
  overrides?: Record<PartKey, { boardId?: string; edges?: Partial<Record<Edge, string | null>> }> }
interface Body { id: string; width: Size; tiers: { id: string; height: Size; interior: LayoutNode }[] } // carcass + optional top box (nadstawka)
type Size = { mm: number } | { flex: number };
interface ConstructionSettings {
  top: 'between' | 'over'; bottom: 'between' | 'over';
  back: { kind: 'groove' | 'nailed' | 'none'; groove: { w: 4; d: 6; inset: 10 } };
  base: { kind: 'plinth' | 'legs' | 'none'; h: number; setback: number; legSystemId?: string };
  connector: { systemId: string; autoSwitch: boolean };  // see §3, step 5
  edgePolicyId: string; frontGaps: { outer: number; between: number }; wallFixing: boolean }
type LayoutNode =
  | { kind: 'split'; id: string; axis: 'x' | 'y'; children: LayoutNode[]; sizes: Size[];
      dividers: { id: string; kind: 'partition' | 'fixedShelf' | 'adjShelf' | 'virtual'; boardId?: string; setback?: number }[] }
  | { kind: 'cell'; id: string; insert?: Insert };
type Insert =
  | { kind: 'rail'; id: string; systemId: string; axisBelowTop: number }
  | { kind: 'drawers'; id: string; placement: 'internal' | 'external'; systemId: string; nl: number | 'auto';
      items: { id: string; height: Size; heightClass?: string }[]; spacer: 'auto' | number }
  | { kind: 'trouserRack' | 'lift' | 'shoeRack'; id: string; systemId: string; params?: Record<string, number> };
type FrontSpec =
  | { kind: 'hinged'; id: string; covers: string /*nodeId*/; leaves: 1 | 2; hingeSide?: 'L' | 'R';
      style: 'overlay' | 'inset'; hingeSystemId: string; handle?: HandleSpec; boardId?: string }
  | { kind: 'sliding'; id: string; systemId: string; leafCount: number | 'auto'; mount: 'inCarcass' | 'niche';
      leaves: { fillings: { height: Size; kind: 'board' | 'mirror' | 'glass'; boardId?: string }[] }[]; softClose: boolean };
```

**Layout: a guillotine split tree per carcass**, chosen over a cell grid.
- Every divider is a rectangle spanning exactly its parent, so panels, joints and assembly order are unambiguous.
- Each column keeps its own shelf heights.
- `mergeCells` removes the divider between siblings. For non-siblings it restructures the tree when the shelves line up, and otherwise refuses with a reason.
- The editor can still show grid handles.

**Adjustable shelves are dividers, not inserts.** Every shelf bounds a compartment that holds a rail or drawers, so "dodaj 4 półki" is an editor macro. Each cell holds one insert; stacking uses virtual dividers.

**Hinge overlay per door edge is derived, not stored.** Each door edge looks at the panel it sits on:
- If the neighbour across that panel also has a front, the edge stops at the panel centre − gap/2 (half overlay).
- Otherwise it stops at the outer face − gap (full overlay).
- For 'inset' style it sits at the inner face + gap.

**Sliding-door mounts:**
- `mount:'inCarcass'` (free-standing) means one body, with leaves between its sides. The interior depth shrinks by the track zone.
- `mount:'niche'` puts the door plane in front of any number of bodies, with tracks on the ceiling or top filler (blenda) and on the floor.

**Catalog.** Formulas are TypeScript; data tables (decors, prices) are JSON validated by zod. The catalog is injected into the build, not global.

```ts
interface Meta { id: string; name: string; maker: string; verified: boolean; sources: { url: string; note?: string }[] }
interface Board extends Meta { kind: 'chipboard'|'mdf'|'hdf'|'plywood'; decor: string; tNom: number; tAct: number;
  sheet: { l: number; w: number }; grain: boolean; E: number; kgM2: number }
interface EdgeBand extends Meta { decor: string; w: number; t: number }
interface HardwareItem extends Meta { unit: 'szt'|'mb'|'kpl'; pack?: number; tools?: ToolId[] }
interface ConnectorSystem extends Meta { positions(len: number): number[];      // 37 from both ends, ≤224 apart
  ops(j: ButtJoint, at: number): { host: HoleTpl[]; guest: HoleTpl[] }; bom(j: ButtJoint, n: number): BomLine[] }
interface HingeSystem extends Meta { cup: { dia: 35; depth: number };
  arms: { overlay: 'full'|'half'|'inset'; X: number; item: string }[]; plateH: number[];
  bRange: [number, number]; lateralAdj: number; endOffset: number; count(d: { h: number; w: number; kg: number }): number;
  keepOut: { depth: number; half: number }; intrusion: { at90: number; arm: number };
  plateHoles: HoleTpl[]; maxDoor: { w: number; kg: number } }
interface DrawerSystem extends Meta { lengths: number[]; minDepth(nl: number): number;
  derive(i: { lw: number; nl: number; frontH: number; placement: 'internal'|'external'; boxT: number }):
    { parts: PartSpec[]; carcassHoles: HoleTpl[]; boxHoles: HoleTpl[]; frontHoles: HoleTpl[]; bom: BomLine[] } }
interface SlidingDoorSystem extends Meta { trackZone: number; maxLeafKg: number; leafW: [number, number];
  defaultLeaves(s: number): number;
  derive(i: { s: number; h: number; n: number; leaves: LeafSpec[]; softClose: boolean }):
    { leafW: number; leafH: number; fillings: FillingSpec[]; profiles: CutLen[]; tracks: CutLen[];
      overlaps: number[]; bom: BomLine[] } }
interface CuttingServiceProfile extends Meta { sheet: { l: number; w: number }; trim: number; kerf: number;
  minPart: { l: number; w: number }; precision: 1 | 0.5 | 0.1; tolerance: number;
  services: { cups?: { b: number }; groove?: boolean }; prices: PriceTable; format: CutListFormatId }
```

`RailSystem`, `ShelfPinSystem`, `LegSystem` and `AccessorySystem` follow the same pattern. Adding a manufacturer means one file that implements an interface, one registry entry, and table-driven tests taken from its PDF.

## 3. Engine pipeline

`build(project, catalog) → BuildResult` is pure and deterministic: no `Date` or `Math.random`, and iteration is sorted by key. It is memoised per unit by a structural hash; nesting and price are aggregated across units. Generators append to a `BuildCtx` in a fixed order:

| # | Stage | What it does |
|---|---|---|
| 1 | `normalize` | Migrate and validate with zod. Merge defaults (type defaults ← cutting profile ← user). Convert niche measurements to dimensions (`layout/builtIn.ts`: smallest measurement minus clearance; fillers with scribe allowance). Compute `frontZone` (sliding: track zone + 10–20 mm). |
| 2 | `layout/solve` | Body and tier boxes, base, interior rectangles. Interior depth spans from the back plane + 2 mm to D − frontZone. Recursive split: free space = extent − Σ actual divider thickness − fixed sizes; flex sizes share the rest by weight (§6). |
| 3 | `parts/*` | Carcass panels; back (+10 mm in a groove, −4 mm nailed, split above 2050 mm); plinth; dividers; fronts (gap and overlay rule); fillers. |
| 4 | `joints` | Generators declare joints from the known topology: butt `{host, hostFace, guest, guestEdge, segment}`, groove, nailed, pins, faceScrew (between bodies and tiers), hinge, runner, wall. Edge exposure (front / exposed / in joint / back / wall) drives banding through the edge policy. `joints/contacts.ts` checks geometrically that every contact has a declared joint and vice versa. |
| 5 | `hardware/connectors` | Runs the `ConnectorSystem` for each butt joint. Confirmat needs the host's outer face to be reachable and not a show face. Otherwise `autoSwitch` uses minifix + dowels, e.g. a wall-side panel in a built-in or the top of a chest. Caps go on visible through-faces. When joints meet one panel from both sides, their connector positions are staggered. |
| 6 | `hardware/*` | Shelf pins (System 32 rows 37 mm from the interior front and 37 mm from the back panel face; only ±3 holes around each adjustable shelf). Drawers (`system.derive`, plus spacer strips behind hinged doors). Rails (length = clear width − 2…4 mm; end supports plus a middle support). Hinges, sliding doors, legs, wall brackets. |
| 7 | `machining` | Map hole templates into panel frames. Merge coincident identical holes (e.g. a hinge plate on System 32 holes). Mark `by` according to the profile's services. |
| 8 | `ids` | Keys, labels, signatures, grouping (§5). |
| 9 | `validation` | Diagnostics (below). |
| 10 | `outputs`, `assembly` | Below and §4. |

**Hinges** (`hardware/hinges.ts`):
1. Door weight = area × kg/m² × 1.1, then n = `system.count(h, w, kg)`. The extra hinge for doors wider than about 600 mm lives inside the system.
2. Place cup centres 100 mm from each end and the rest evenly between.
3. If a cup's keep-out box on the host collides with a panel, rail support or runner, try shifts of ±20, ±32 and ±40 mm. If none works, move to the nearest free interval. If there is none, raise an error with a fix hint.
4. Overlay solver: measure FA from the geometry. Choose arm X and plate height H so that B = FA − X + H is closest to the service's B (cups drilled at 22.5 mm → B = 5). The remaining difference must be within the ±2 mm side adjustment.
5. The cup goes on face A at y = B + 17.5 from D1. Plate holes go on the 37 mm line of the host.

**Where each formula lives:**

| Formula | File |
|---|---|
| Shelf sag δ and L_max | `formulas/shelfSag.ts` |
| Stand-up clearance √(H²+D²)+25 | `formulas/standUp.ts` |
| Panel weight | `formulas/weight.ts` |
| System 32 rows | `formulas/system32.ts` |
| FA = X + B − H | `formulas/hingeOverlay.ts` |
| Hinge X values and hinge count | `catalog/hinges/blumClipTop110.ts`, `gtv110.ts` |
| Door and drawer-front gaps | `engine/parts/fronts.ts` |
| Back panel size and split | `engine/parts/back.ts` |
| Connector positions and holes | `catalog/connectors/confirmat7x50.ts`, `minifix15.ts` |
| Drawer box dimensions | `catalog/drawers/gtvH45.ts`, `blumTandemboxAntaro.ts` |
| Rail length and supports | `catalog/rails/*.ts` |
| Sliding leaf, filling, profile and track sizes | `catalog/sliding/lagunaRamaGama.ts`, `sevrollGemini18.ts`, `komandorKallisto29.ts` |
| Niche → design dimensions | `engine/layout/builtIn.ts` |
| Finished → cut size | `outputs/cutlist.ts` |
| Price | `outputs/pricing.ts` |

**Validation** (`validation/rules/*.ts`, one rule per file):

```ts
interface Rule { id: string; category: 'structure'|'ergonomics'|'production'|'hardware'|'safety'|'catalog';
  check(s: BuildState, c: Catalog): Diagnostic[] }
interface Diagnostic { ruleId: string; severity: 'error'|'warning'|'info'; key: string;
  params: Record<string, number | string>; targets: { parts?: PartKey[]; nodes?: string[] };
  fixes?: { key: string; commands: EditCommand[] }[] }
```

- **Fix hints are `EditCommand`s**, the same pure reducers (`edit/`) the UI uses for editing and undo. Applying a fix is one dispatch.
- Messages are a key plus parameters, with Polish templates in `i18n/pl.ts`. Tests assert on keys, not strings.
- An error blocks export unless the user acknowledges it.

The v1 rules:
- `shelf.sag`: warning above L_max, error above 900 mm; fixes are 25 mm board or a partition.
- `door.size`, `door.weight`, `door.hingeSpan`.
- `partition.spacing`: 800 mm, or 650 mm with heavy sliding doors.
- `standUp`: needs the ceiling height. Fixes: add a top box, or assemble standing (needs H + 10 mm, or H + 40 mm with sliding doors).
- `niche.fit`.
- `drawer.hingeIntrusion`: spacer ≥ 15 mm, or ≥ 25 mm at hinge height, or a 155° hinge.
- `drawer.slidingZone`: the drawer front must sit behind the tracks and within one leaf's opening.
- `partition.underOverlap`: partitions under the leaf overlaps.
- `part.minSize` and `part.sheetFit` (grain-aware, after trim).
- `hole.collision`: drilled holes may not overlap; gap between hole walls ≥ 2 mm; edge distance; at least 4 mm of material left under a blind hole.
- `joint.minConnectors`.
- `rail.clearance`: 1500 mm for long clothes, 1000 mm for short.
- `hanging.depth`: ≥ 580 mm.
- `body.width`: warning above 1000 mm.
- `back.split`, `wallFixing`, `catalog.unverified` (info).

**Outputs.** The 3D model, lists, drawings and assembly steps all read the same flat arrays: `panels[]`, `hardware[]` (placements with world transforms) and `linear[]` (rails, profiles, tracks).
- **Cut list:** `CutListRow { lp, labels, name, unit, boardId, tNom, l, w, qty, grain, D1, D2, S1, S2, cutL, cutW, serviceOps, notes }`. Cut size = finished size − band thickness on each banded edge. Exporters (meble.pl CSV in UTF-8 with BOM, `;` separator and CRLF; Forpłyt; eRozrys; OpenCutList) only map rows.
- **Fronts list:** includes cup positions for the service. For sliding doors it gives both the order-to-measure spec and the DIY profile/filling cut list.
- **BOM:** aggregated by item, rounded up to pack sizes, edge-band metres with allowance, linear parts matched to stock lengths.
- **Machining per panel.**
- **Nesting:** `NestingInput` (cut sizes, grain lock, sheet minus trim, kerf), estimated by a deterministic guillotine first-fit-decreasing packer behind a `Nester` interface. A WASM optimiser can replace it later, running in a worker outside the core.
- **Price** broken down into board, cutting, banding, services and hardware.

## 4. Assembly planner (`assembly/`)

The planner (order and content) is separate from the presenter (step images). Generators emit `AssemblyFact`s: `premount`, `join`, `subassembly` (drawer box, door, sliding leaf), `install`, `adjust`, `finish`. The planner sorts them into fixed phases taken from research B1:

| Phase | Content |
|---|---|
| P0 | Inventory and workspace |
| P1 | DIY drilling, per panel and grouped by jig; face holes before edge holes |
| P2 | Subassemblies |
| P3 | Hardware fitted to flat panels (dowels, cam bolts, hinge plates, runner members, rail sockets) |
| P4 | Carcass, per tier |
| P5 | Back panel |
| P6 | Base, raise (2 people), level |
| P7 | Join bodies and tiers, fix to wall |
| P8 | Interior |
| P9 | Fronts; for sliding doors, tracks first, then leaves with the inner leaf first |
| P10 | Adjustment |
| P11 | Caps, handles, bumpers |

**P4 "lying" template:**
1. Lay the left side face A up as the base.
2. Sweep left to right over the vertical panels. After each one, attach the panels it hosts, bottom to top.
3. A grooved back slides in before the closing side.
4. A nailed back belongs to P5: carcass front down, check diagonals, nail about every 100 mm.

A **"standing"** template is used when the stand-up check fails and the user keeps full height (the built-in default). Conditional steps are predicates on the settings and facts.

```ts
interface AssemblyStep {
  id: string;                                   // hash(phase, partKeys, jointIds), stable for image caching
  phase: Phase; action: 'attach'|'insert'|'screw'|'slide'|'flip'|'raise'|'level'|'fix'|'hang'|'adjust';
  titleKey: string; parts: { key: PartKey; state: 'new' | 'context' }[];
  hardware: { itemId: string; qty: number; joints?: string[] }[];
  tools: ToolId[]; warnings: ('twoPersons'|'orientation'|'diagonals'|'wallFixing')[];
  camera: { pose: 'standing'|'lyingOnLeft'|'lyingOnBack'|'frontDown'; view: 'iso'|'front'|'top'|'detail';
            focus: PartKey[]; explode: { key: PartKey; dir: Axis6; dist: number }[] };
  repeat?: number; dependsOn: string[] }
```

- Identical subassemblies collapse into one step marked ×n.
- `twoPersons` fires for parts longer than 1500 mm or heavier than 25 kg.
- `orientation` fires when a part's holes don't look the same after the blank's symmetric turns, using the same signature code as §5.
- Tools come from the operations and items (stepped drill 5/7/10, Forstner bits 15/35, hammer, spirit level). The inventory page is the labels plus the BOM.

## 5. IDs, labels, grouping

- **IDs:** node, divider, insert and front IDs come from `project.nextId` and are allocated by edit commands.
- **PartKey** is a path of stable IDs plus a role, never an ordinal: `u3/b1.t1/side:L`, `u3/b1.t1/div:n17`, `u3/b1.t1/back:n17`, `u3/f4/leaf:R`, `u3/i9/dw:n22/side:L`, `u3/f5/leaf2/fill:n30`.
  - It survives changes to dimensions, materials and inserts, and disappears only when its node is deleted.
  - Overrides are keyed by PartKey; orphaned overrides produce an info diagnostic.
- **Labels** are recomputed on each build as `{code}[-K{n}{N if top box}]-{abbr}{ordinal}`.
  - Ordinals follow position, left to right then bottom to top.
  - Abbreviations:

    | Code | Meaning |
    |---|---|
    | BL / BP | bok lewy / bok prawy |
    | WG / WD | wieniec górny / wieniec dolny |
    | PZ | przegroda |
    | PS / PR | półka stała / półka ruchoma |
    | PL | plecy |
    | CK | cokół |
    | MS / BLD | maskownica / blenda |
    | LD | listwa dystansowa |
    | DL / DP | drzwi lewe / drzwi prawe |
    | FS | front szuflady |
    | SB / ST / SC / SD | szuflada: bok / tył / czoło / dno |
    | SK / WP | skrzydło / wypełnienie |

  - Examples: "SZ1-BL", "SZ1-K2-PS3".
  - Exporting freezes the labels in a snapshot stored with the project.
- **Grouping:** cut identity = (board, nominal thickness, l, w, grain, band per edge, service machining). It is compared as the smallest serialisation over the panel's four rigid symmetries; plain decors also sort l and w. Rows show compressed labels such as "SZ1-PR1–6". Physical identity, which includes DIY holes, drives the drilling sheets: "weź jedną z SZ1-BL/BP, wierć jako BL".

## 6. Numeric policy

- Millimetres as JavaScript doubles. Integer tenths of a millimetre were rejected because they clutter every formula.
- User inputs are whole millimetres.
- **Actual thickness** (`tAct`, e.g. 18.6) is used in all geometry and all manufacturer formulas (side thickness KD, inner width LW). Nominal thickness is used only for the cut-list "Gr" column and for choosing hardware variants.
- **Round once**, when the part is created, with `q(v, step, mode)` using `Math.floor(v/step + 1e-9)`. The step is `profile.precision` (1 mm by default). The mode depends on what the dimension does:
  - fit-between parts (shelves, partitions, backs): floor
  - fronts: floor, so gaps only grow and never drop below the minimum
  - manufacturer system formulas: as the manufacturer specifies, floor by default
  - everything else: nearest
- **Flex sizes:** compute the ideal widths, then quantise with the largest-remainder method. The leftover fraction from actual thickness becomes a gap of under 1 mm. Panel positions follow from that and may be fractional.
- Hole coordinates are stored at 0.1 mm. DIY sheets show 0.5 mm; CNC uses 0.1 mm.
- **Tolerances:**
  - equality: 1e-6
  - contact: 1.0 mm
  - overlap: 0.05 mm
  - fit-critical dimensions (box width for ball-bearing runners, sliding fillings) are flagged and get "±0,5" in the cut-list notes.
- Decimal commas and other locale formatting happen only in the exporters.

## 7. Testing (vitest + fast-check)

- **Formula tests:** table-driven, each case citing its source. Cases include Laguna bP = (S − 12)/2, Sevroll d = (D − 3 + Z)/N, Blum B and hinge count, GTV H45 box width LW − 25.4, L_max ≈ 740 / 590 mm, and stand-up 2400×600 → 2499 mm. Systems with `verified: false` have tests prefixed `assumption:` that pin the current values.
- **Golden fixtures** (`__fixtures__/golden/`): project JSON plus the expected cut-list CSV, BOM, machining JSON and step outline. They are worked out by hand in a spreadsheet independently of the code, and cross-checked against Meble BIS or wholesaler output where possible. They are never auto-updated: `--update` plus a manual review of the diff.

  | Fixture | Furniture |
  |---|---|
  | R1 | Shelving unit 800×2000×300 |
  | R2 | Chest 1000×800×450 with 4 drawers on GTV H45 runners |
  | R3 | Wardrobe 1000×2200×600 with 2 doors, rail, 2 internal drawers |
  | R4 | 2700 wide, 3 bodies with top boxes |
  | R5 | Laguna sliding wardrobe 1800×2400×650 |
  | R6 | Uneven 2400 niche, 3-leaf Sevroll, fillers |
  | R7 | TV unit 1800×450×400 |
- **Property tests:** `arbProject` generates bounded dimensions, trees up to depth 3, and random inserts and fronts. `fc.commands` runs model-based sequences of `EditCommand`s. The invariants:
  1. A build never throws and is deterministic, including after a JSON round-trip.
  2. Panel volumes don't overlap; grooves are modelled as material removed.
  3. Holes stay inside their panel, don't overlap each other, and keep their edge and depth limits.
  4. Every butt joint has ≥ 2 connectors. Every adjustable shelf has 4 pins in drilled holes on 2 hosts.
  5. On every split, Σ cells + Σ dividers = extent, within 1 mm.
  6. Every part fits the sheet, or an error diagnostic exists.
  7. Front gaps are ≥ minimum and fronts don't overlap.
  8. Geometric contacts match declared joints exactly.
  9. BOM equals placements, and cut-list area equals Σ panel area.
  10. Every part is introduced in exactly one assembly step, and steps are in a valid dependency order.
  11. The set of PartKeys is unchanged by dimension or material edits.
  12. Mirroring the layout mirrors the machining.

  Failing seeds become regression fixtures.

## 8. Modules and build order

```
src/core/
  index.ts      build, migrate, applyCommand, public types
  model/        zod schemas, types, migrations/, defaults/<type>.ts
  edit/         EditCommand reducers, id allocator, mergeCells
  geometry/     Vec3, Axis6, Placement, AABB, panelFrame, symmetry
  numeric/      q(), eps, largestRemainder
  formulas/     shelfSag, standUp, weight, hingeOverlay, system32
  catalog/      types, registry, boards/, edges/, hardware/, connectors/, hinges/, drawers/,
                rails/, sliding/, accessories/, services/ (cutting profiles), tools
  engine/       build, ctx, normalize, layout/{solve,builtIn}, parts/{roles,carcass,back,base,dividers,
                fronts,fillers}, joints/{declare,contacts}, hardware/{connectors,pins,hinges,drawers,rails,
                sliding,legs,wall}, machining/{map,merge}, ids/{keys,labels,signature}
  validation/   registry, rules/*
  outputs/      cutlist, exporters/, fronts, bom, machining, nesting/, pricing
  assembly/     facts, planner, templates/{lying,standing,drawerBox,door,slidingLeaf}, tools
  i18n/pl.ts    testing/{arbitraries,golden}
```

Purity is enforced by `tsconfig.core.json` (`lib: ["ES2023"]`, `types: []`) and by ESLint `no-restricted-imports` blocking react, three and DOM APIs.

**Build order:**

| Milestone | Scope | Fixtures |
|---|---|---|
| **M0** | Geometry, numeric policy, model v1, edit commands, catalog types, minimal catalog (one board, HDF, two edge bands, confirmat, shelf pins, meble.pl profile), test harness | — |
| **M1 Shelving unit** | Single body, nailed back, plinth or legs, split tree, confirmat, System 32, edge exposure, cut list / BOM / machining / nesting / price v0; rules sag, spacing, sheet, min size, collisions; "lying" template | R1 + all property tests |
| **M2 Chest / TV unit** | GTV H45 drawers, fronts engine, grooved back, minifix, drawer-box subassembly | R2, R7 |
| **M3 Hinged wardrobe** | Hinge systems (count, overlay solver, avoidance, service-drilled cups), rails, internal drawers with spacers, multiple bodies and tiers, wall fixing, stand-up check | R3, R4 |
| **M4 Sliding doors** | Laguna, Sevroll and Komandor systems; front zone; order-to-measure and DIY cut list; overlap rules | R5 |
| **M5 Built-in** | Niche → dimensions, fillers, top filler, ceiling tracks, "standing" template, automatic minifix for wall-side panels | R6 |
| **M6** | Wholesaler exporters, premium systems once verified, pluggable nesting optimiser | — |

### Critical Files for Implementation

All of these are still to be created:
- src/core/model/schema.ts
- src/core/geometry/panelFrame.ts
- src/core/catalog/types.ts
- src/core/engine/build.ts (with engine\layout\solve.ts)
- src/core/assembly/planner.ts

Source of the encoded values: docs/plan-wdrozenia.md

I've revised the design for the new priority. The first build slice is now the free-standing sliding-door wardrobe, and the cut-list export no longer assumes a particular wholesaler. The revised item 8 below replaces the old one in full. The amendments after it are the changes elsewhere that this slice needs; everything else in the design is unchanged.

## Revised §8: build order

**Sliding system for the first slice: Sevroll Gemini 18 with the Linia handle.**
- Its published formulas work for any number of leaves and give leaf width and overlap directly. The 3D model, the partitions placed under overlaps, and the overlap check all need those numbers.
- Its filling is one 18 mm board in the carcass decor, so the same sheet serves both and it lands in the same cut-list section.
- **Gap:** the research gives neither the profile cut lengths nor the exact track-zone depth for Gemini. Those catalog values stay marked unverified and must be checked against Sevroll's technical sheet before the door part of R1 is frozen.
- Laguna RAMA/GAMA comes in M2: divided fillings and mirror, and its handle and rail formulas are already known. Switching systems is a catalog change only; the interface is the same.

**M0 – Foundations.**
- Geometry, numeric policy, data model v1 (zod schemas, migration stub), edit commands, catalog types.
- Minimal catalog for M1: 18 mm chipboard (one decor with its actual thickness), 3 mm HDF, ABS edge band 22×0.8, confirmat 7×50 with caps, Ø5 shelf pins, oval rail 30×15 with end and middle supports, the Gemini 18 kit and tracks, 3.5×16 screws, 1.2×16 HDF nails, wall brackets, and a generic cutting-service preset.
- vitest, fast-check and the golden-fixture harness.

**M1 – First vertical slice: free-standing sliding-door wardrobe.** Type `wardrobe`, a single body with `mount:'inCarcass'`.
- **Carcass:**
  - Sides go to the floor; top and bottom sit between the sides.
  - Plinth flush at the front, plus a rear support strip.
  - Nailed HDF back. If it is wider than 2050 mm, it is split at the partition nearest the middle.
- **Sliding doors:**
  - The opening is S × H: between the sides, and from the top face of the bottom panel to the underside of the top panel.
  - Leaf count N = max(2, ⌈S/1000⌉).
  - Leaf width d = (S − 3 + 17(N − 1))/N, rounded down. Leaf height h = H − 42, or H − 44 with soft-close.
  - Board filling (h − 2) × (d − 7): no edge banding, flagged as fit-critical.
  - The top track sits under the top panel and the bottom track on the bottom panel, both flush with the front edge.
  - Tracks are cut to S from stock lengths of 1.70 / 2.35 / 3.00 / 4.05 / 6.00 m.
  - Track screws 3.5×16: first one 50 mm from each end, then at most every 200 mm (top) or 400 mm (bottom). They are driven on site through the track, not pre-drilled.
  - The BOM lists the kit. Two door paths: (a) an order-to-measure spec, (b) a DIY profile cut list (flagged unverified).
- **Interior:**
  - The layout tree has partitions placed under the leaf overlaps by default, plus fixed shelves, adjustable shelves and hanging rails.
  - Usable depth runs from the back plane to D − track zone (~80 mm) − clearance (15 mm).
  - The front row of System 32 shelf-pin holes is 37 mm behind that usable front.
  - Rails are centred in the usable depth, 40–60 mm below the shelf above.
- **Rules:**
  - shelf.sag, partition.spacing (650 mm if a leaf weighs more than 35 kg).
  - partition.underOverlap: every overlap needs a partition within tolerance.
  - sliding.leafLimits: width, height, weight ≤ 50 kg.
  - hanging.depth (checked on usable depth), rail.clearance.
  - standUp, with the fix hint "obniż do H_max = √((C − 25)² − D²)", where C is the ceiling height.
  - body.maxWidth: the top and bottom must fit the sheet length minus 2 × trim.
  - part.minSize, part.sheetFit, back.split, hole.collision, joint.minConnectors, wallFixing, catalog.unverified.
- **Outputs:**
  - Universal cut list (below).
  - BOM.
  - Per-panel machining plus DIY drilling-sheet data: views, dimension chains from S1/D1 at 0.5 mm, orientation key, jig hints.
  - Nesting estimate: sheets per material, using the profile's kerf and trim.
  - Assembly plan using the "lying" template.
- **Assembly specifics:**

  | Phase | Steps |
  |---|---|
  | P4 | Left side down → bottom, top, column-1 shelves → partitions through top and bottom → … → right side |
  | P5 | Front down, check diagonals, nail the back pieces (also to the partition edge) |
  | P6 | Plinth and rear strip, raise (2 people), level |
  | P7 | Wall brackets |
  | P8 | Pins, shelves, rails cut to length |
  | P9 | Top track, then bottom track, then stoppers; leaves go in back channel first |
  | P10 | Adjust the carriage screws for even gaps, then soft-close and brushes |
  | P11 | Caps |

  Tracks are not mounted before P9, because the carcass lies front-down in P5.
- **Golden fixtures:**
  - **R1a:** 1600×2300×650, 2 leaves, 2 columns (rail plus top shelf | shelves).
  - **R1b:** 2400×2300×650, 3 leaves, 3 columns (long hanging | shelves | 2 short rails), with the back split.
  - Expected diagnostics are part of each fixture. At 650 mm depth, the usable depth is 552 mm, so a hanging-depth warning is intended.
  - **R1a hand check** (actual thickness 18.0): S = 1564, H = 2164 → N = 2, leaf 789 × 2122, filling 2120 × 782, tracks 1564 from 1.70 m stock.
- **Exit criterion:** for R1a and R1b you can configure the wardrobe, see it in 3D, and get the universal CSV, BOM, drilling sheets and assembly steps, with all property tests passing.
- A shelving unit is this slice with no fronts, so it needs no new engine code. It is released with M5.

**M2 – Wardrobe completeness.**
- Internal drawers on GTV H45 runners. Drawer fronts stay behind the track zone, and drawer width must fit within one leaf's opening, with spacers added automatically.
- Laguna RAMA/GAMA: divided fillings, a mirror/glass order list, the full profile cut list.
- Multiple bodies and top boxes (nadstawki), the "standing" assembly template, grooved back, minifix with dowels.
- First price estimate from an editable price list.
- Golden R2: a two-body sliding wardrobe with top boxes and drawers.

**M3 – Hinged doors.**
- Fronts engine (gap and overlay derivation).
- Hinge systems: count, overlay solver, avoiding shelves and partitions, cup and plate holes, optional cups drilled by the wholesaler.
- Rule for internal drawers clearing the hinges.
- Golden R3.

**M4 – Built-in wardrobes (wnękowe).**
- Niche measurements → dimensions, fillers with extra width for trimming to the wall, top filler.
- `mount:'niche'`: tracks on the ceiling or filler and the floor, one door plane in front of several bodies.
- Minifix chosen automatically for panels against a wall.
- Golden R4.
- M3 and M4 depend only on M2, so they can be swapped or built in parallel.

**M5 – Chests, TV units, shelving.** External drawers and drawer fronts, legs, presets. Goldens R5–R7.

**M6 – Later.** Exporters for specific wholesalers once one is chosen (thin mappings over the universal rows), a pluggable nesting optimiser, premium hardware systems after verification.

## Amendments elsewhere that M1 needs

- **§2 Project:** `cuttingServiceId` becomes `cuttingService: CuttingServiceProfile`, an editable copy seeded from a preset. Editing it re-runs only validation and nesting; changing precision also re-rounds dimensions.
- **§2 Divider:** add `anchor?: { to: 'slidingOverlap'; index: number }`, allowed only on the body's top-level column split.
  - The sliding preset creates N − 1 anchored partitions.
  - If the automatic leaf count changes, a diagnostic offers the fix `syncPartitionsToLeaves`.
- **§2 Base:** the plinth consists of the front plinth plus a rear strip, labelled CK and CKT.
- **§3 Layout solve order:**
  1. Carcass panels.
  2. Opening S × H.
  3. `SlidingDoorSystem.derive`, which needs only the opening.
  4. Interior split. Anchored partitions are fixed at overlap centres and divide the other columns into independent segments.

  Because step 3 depends only on the opening, there is no circular dependency.
- **§3 `SlidingDoorSystem` gains:** `frontClearance`, `aboveCarcass`, `leafT`, `channels(n)`, `maxFillingsPerLeaf` (1 for Gemini), `fillingEdges: 'none'`, `trackScrews { endOffset, pitchTop, pitchBottom, item }` and `trackStock[]`. `derive()` also returns each leaf's x-range and channel, plus the overlap centres.
- **§3 Stand-up correction:** the "+40 mm with sliding doors" in research B1 matches IKEA PAX, whose rail sits on top of the frame.
  - Standing-assembly clearance becomes H + 10 + `aboveCarcass`. That is H + 10 here, since our tracks sit under the top panel.
  - The rule for assembling lying down and tilting up, √(H² + D²) + 25, is unchanged.
- **§5 Labels:** SK1…n (skrzydło), WP (wypełnienie, e.g. SZ1-SK2-WP), TG/TD (tor górny/dolny), PRF (profil), CK/CKT.
- **§7 Extra property tests:**
  - No interior part enters the front zone.
  - Σ leaf widths − Σ overlaps lies between S − 3 − N and S − 3, the range allowing for rounding down.
  - Every overlap has a partition within tolerance.
  - Each track fits its stock length, and the screw count matches the pattern.

## Universal cut-list export and editable cutting-service profile

```ts
interface CuttingServiceProfile {        // persisted in Project, edited in UI, zod-validated
  presetId?: string; name: string;
  sheet: { l: number; w: number };       // 2800×2070 default; Board may override
  kerf: number;                          // 4.4
  trim: number;                          // per sheet edge, 10 (meble.pl: 15)
  minPart: { long: number; short: number };   // 240 / 100
  precision: 1 | 0.5 | 0.1;              // grid for finished dims, default 1
  tolerance: number;                     // ±1, printed in the header
  bandAllowance: number;                 // mm per banded edge, for BOM metres
  services: { cups: boolean; groove: boolean; cupB?: number };  // default false → all holes DIY
}
```

`outputs/exporters/universalCsv.ts` is pure: the caller passes `exportedAt`, and the core never calls `Date.now()`.
- **Format:** UTF-8 with BOM, `;` separator, CRLF line endings, decimal comma. One section per material and nominal thickness.
- **Header block** spells out the conventions so any wholesaler can read the file:
  - Finished sizes include edge banding.
  - Długość = along the grain.
  - D1/D2 are the edges along the length; D1 is the front/visible edge.
  - S1/S2 are the edges along the width.
  - Cut size = finished size − band thickness on opposite edges, with no pre-milling allowance.
  - Tolerance comes from the profile.
- **Columns:** `Lp; Etykieta; Nazwa; Moduł; Materiał; Gr; Dł. gotowa; Szer. gotowa; Ilość; Słoje (1/0); D1; D2; S1; S2; Legenda obrzeży; Dł. cięcia; Szer. cięcia; Obróbki; Uwagi`.
  - Each edge cell holds a band code; a legend at the end maps codes to type, width × thickness and decor.
  - `Uwagi` carries notes such as "wymiar krytyczny ±0,5" for the door fillings.
- **Footer:** m² per material, band metres per code, sheet estimate.
- The same `CutListRow[]` feeds the on-screen table and any later wholesaler-specific exporter.
- **Validation uses the profile:**
  - part.minSize checks long and short sides.
  - part.sheetFit checks against the sheet minus 2 × trim and respects grain.
  - Nesting uses kerf and trim.
  - The 100 mm plinth and the rear strip sit exactly at the default minimum, so lowering them triggers a warning.

### Critical files for implementation
- src/core/catalog/sliding/sevrollGemini18.ts
- src/core/engine/layout/solve.ts
- src/core/model/schema.ts
- src/core/outputs/exporters/universalCsv.ts
- src/core/assembly/planner.ts

