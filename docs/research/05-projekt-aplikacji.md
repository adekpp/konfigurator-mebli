# Projekt 05 — aplikacja: stos, UI/UX, 3D, rysunki, eksport, testy, CI

> Projekt aplikacji wokół BuildResult: wersje bibliotek (npm 2026-12-04), układ ekranu, edytory, widok 3D, rysunki 2D, szablony 1:1, instrukcja, struktura repo, CI.
>
> Raport źródłowy w języku angielskim, przygotowany podczas researchu 2026-12-04 (agent badawczy, WebSearch/WebFetch).
> Polskie streszczenie i decyzje: `docs/plan-wdrozenia.md` (załączniki A–C) oraz `docs/adr/`.
> Propozycje kalkulacji cen w tym raporcie są archiwalne. [Aktualny zakres](../PROJECT_STATE.md) obejmuje zestawienia ilościowe.
> Wartości oznaczone [!], [?] lub UNVERIFIED wymagają weryfikacji przed użyciem w produkcji (flaga `verified: false` w katalogu).

---

I have enough to give the full design. I didn't write any files: I'm in read-only mode, and the parent agent reads this message directly.

# Konfigurator mebli: application architecture

Versions below come from the npm registry and official docs, checked on 2026-12-04.

**Four facts shape the stack:**
- `typescript@latest` is **7.0.2**, the new native (Go) compiler. It has no JavaScript API until 7.1. typescript-eslint 8.74 only supports `typescript <6.1`, and dependency-cruiser also needs the old TS API. That rules out ESLint, so the lint tool is **Biome**.
- @react-three/fiber 9.8.2 only supports `react >=19 <19.4`, so React stays pinned to `~19.3`.
- Node 26 is now LTS (26.14.0, "Lithium").
- pnpm's latest is 12.26. Pin `packageManager: pnpm@10.34.9` instead, which is the same major as the local 10.0; pnpm switches to it automatically.

## 1. Tech stack

| Area | Choice | Why / rejected alternatives |
|---|---|---|
| Build | Vite 8.4.1, @vitejs/plugin-react 6.3.1 | One alias `@ → src`. Don't use `baseUrl`: TS 7 rejects it, and the shadcn docs still add it. |
| UI | React 19.3.1 (pin `~19.3`) | React Compiler stays off in v1. |
| Types | TypeScript 7.0.2 | `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `moduleResolution: bundler`. TS 7 defaults to `types: []`, so list types explicitly. `tsc -b` only type-checks. |
| 3D | three 0.187.0, @react-three/fiber 9.8.2, @react-three/drei 10.7.9 | WebGLRenderer rather than WebGPU, for deterministic screenshots. |
| State | zustand 5.1.0, immer 11.2.14, zundo 2.3.0 | zundo's last release was 2024 but it is tiny; fallback is a ~60-line own history. mutative 2.0.2 isn't needed at our document size. |
| Schemas | zod 4.6.7 | ProjectSpec, catalogue, cutting-service profiles, saved-file envelope. `z.toJSONSchema()` generates docs. |
| UI kit | tailwindcss + @tailwindcss/vite 4.3.5, shadcn CLI 4.24.1 (Radix), lucide-react 1.87.0 | Translate shadcn's hidden screen-reader strings to Polish. |
| PDF | **pdfmake 0.3.15** | See "PDF" below. |
| XLSX | **write-excel-file 4.1.1** (MIT, updated Jun 2026, only dependency is fflate) | Supports several sheets, column widths, bold/fill/borders, number formats and frozen header rows. Its `/universal` build returns a Blob and works in a worker and in Node. exceljs 4.4.0: last release Oct 2023, Node-oriented dependencies, ~1 MB. SheetJS CE: the npm copy is frozen at 0.18.5 with CVE-2023-30533 and CVE-2024-22363, and CE can't write styles. |
| CSV | Own ~30-line writer | `\uFEFF` BOM, `;` separator, CRLF, decimal comma, quote fields containing `; " CR LF`. |
| ZIP | **fflate 0.8.3** | Already pulled in by the XLSX library. JSZip 3.10.2 is dual MIT/GPL, slower and has more dependencies. |
| DXF | **@tarikjabiri/dxf 2.10.1** (MIT, no dependencies, updated Nov 2026) | Has layers, LWPOLYLINE, CIRCLE, TEXT/MTEXT, linear and diameter dimensions, `setUnits`. maker.js 0.19.2 is a modelling library we don't need. dxf-writer's last release was 2022. |
| Cutting optimiser | **Copy the TypeScript core of Nagatani/wood-cutting-optimizer into the repo** (MIT, ~60 KB, no dependencies, deterministic), pinned to commit `f6a19fd4bb` | See "Cutting optimiser" below. |
| Holes in 3D | Simple markers | three-bvh-csg 0.0.19 deferred to an optional close-up of one panel. |
| Saving | idb-keyval 6.3.0; localStorage only for UI preferences | Share link uses the browser's built-in `CompressionStream('deflate-raw')` plus base64url in `#p=v1.…`. No server needed, and lz-string isn't needed. |
| Workers | comlink 4.4.2 | |
| Tests | vitest 5.1.2 (+ @vitest/browser-playwright), fast-check 4.11.0, @playwright/test 1.65.2, pdfjs-dist 6.5.438 (tests only) | |
| Lint/format | **@biomejs/biome 2.6.10** | ESLint 10 + typescript-eslint would need the `typescript → npm:@typescript/typescript6` alias workaround. |
| CI actions | checkout v7, setup-node v7, pnpm/action-setup v6, upload-artifact v7, download-artifact v8 | |

**PDF: pdfmake.**
- **Large tables:** built-in tables with repeating headers and page breaks. @react-pdf/renderer has no real table and slower layout; jsPDF needs the autotable plugin.
- **Vector drawings:** its `svg` node takes our SVG strings directly, through the maintained `@pdfmake/svg-to-pdfkit` fork. It maps SVG `font-family` to the fonts we register, so Polish letters in dimension text work. I confirmed this in its renderer source.
- **No DOM needed:** it runs in a Web Worker and in Node ≥20.19, so Vitest can generate and inspect real PDFs.
- **Why not the others:** svg2pdf.js needs a live DOM element, so it only runs on the main thread. @react-pdf would force every drawing to be rewritten as its own `<Svg>` components.
- **Fonts:** Roboto TTF with the Latin Extended glyphs, passed in as an ArrayBuffer.
- **Exact 1:1 printing:** A4 page = 595.28×841.89 pt. SVG `viewBox` in mm, node width = mm·72/25.4.
- **Fallback:** jsPDF + svg2pdf only if svg-to-pdfkit draws something wrong.

**Cutting optimiser.**
- **Why the Nagatani code fits:** wood-cutting-optimizer already handles:
  - blade width (kerf) and edge trimming
  - grain/rotation lock per part
  - several sheet sizes with cost
  - the guillotine cut *sequence*, for the cutting-diagram PDF
  - offcut classification
  - **1D bar optimisation**, which covers aluminium profiles and tracks for door path (b)
- **Risk:** the repo was created in Sep 2026, has 0 stars and a single author.
- **Mitigation:**
  - Keep the copy in `src/nesting/vendor/` with its LICENSE, behind our own `Nester` interface.
  - Run its JSON test cases.
  - Add our own fast-check checks: no overlaps, parts inside the trimmed sheet, kerf gaps, grain respected, every part placed or reported.
- **Rejected:**
  - gomory is a Next.js app (two-stage cuts only), so it stays a reference.
  - guillotine-packer only has a global rotation switch, no trim, and was last released in 2020.
- **Fallback:** a small own guillotine heuristic.
- **Expectations:** our layout is informational (sheet count drives the price; also a preview). The cutting service re-optimises anyway.

**Licensing flags.**
- Don't copy any code or data tables from OpenCutList (GPL-3.0) or master-robe-builder (no licence).
- Manwe-777/furniture-designer is MIT, so it can be borrowed from with attribution. It also generates 3D-printable drilling jigs, an idea for later.
- Don't scrape decor photos (Egger, Kronospan) or hardware drawings (Blum, Hettich, GTV). Use CC0 textures (ambientCG, Poly Haven) tinted per decor, and draw our own parametric hardware symbols.
- drei's `<Environment preset>` and troika `<Text>` download assets from CDNs. Use three's `RoomEnvironment` and self-hosted fonts instead.
- Add a CI licence check: `pnpm licenses list --prod --json`, failing on GPL/AGPL/SSPL or unknown licences. Keep a `THIRD_PARTY_NOTICES.md`.

## 2. UX and screen layout

**Flow: a short start wizard, then free editing.**
- **Start wizard:** Typ → Wymiary → Układ startowy (preset).
- **Editor:** the left step sidebar navigates but never blocks. The viewport is always live, and each step shows a badge: ✓, ⚠ n or ⛔ n.

**Screen layout (≥1280 px wide):**
- **Top bar:** project name, autosave status, undo/redo, "Udostępnij", "Eksport".
- **Left steps (v1, sliding-door wardrobe):** 1 Wymiary i korpus · 2 Wnętrze · 3 Drzwi przesuwne · 4 Materiały · 5 Okucia · 6 Podsumowanie · 7 Eksport. Later types add "0 Wnęka" (built-in) and "Fronty" (hinged doors, drawers).
- **Centre viewport:** mode switch **3D | Przód | Wnętrze | Drzwi | Formatka**, toggles (Drzwi otwarte, Rozłożenie slider, Otwory, Obrzeża, Wymiary, Ubrania) and camera presets.
- **Right:** a context-sensitive inspector for the selected cell, divider, panel, door leaf, filling, or the current step's settings.
- **Bottom bar:**
  - "⛔ 0 · ⚠ 2 · ℹ 3" opens the warnings drawer.
  - Sheet count with utilisation.
  - Total price, which opens the breakdown.

**Interior editor.** Editing happens in the 2D SVG view, because it gives precision, snapping, accessibility and easy testing. The 3D view shares the same selection.
- **Layout model:** a tree of splits (columns → stacked compartments). "Scal" (merge) removes a divider.
- **Commands:** Podziel pionowo/poziomo, Scal, drag a divider, and set a cell's contents: pusta, półki ×n, drążek, szuflady wewnętrzne ×n, półka na buty, spodniarka, winda.
- **Dragging:** shows live clear heights.
- **Snap order:**
  1. System 32 hole positions, for movable shelves
  2. Shelves in the neighbouring column
  3. Ergonomic heights (rail at 1700/1200/1000 mm)
  4. Even spacing
  5. Whole millimetres
- **Precise entry:**
  - Alt turns snapping off; arrow keys move ±1 mm, Shift+arrow ±32 mm.
  - Double-click opens a number field with a chosen reference ("od dołu / światło nad / pod").
  - Number fields accept a comma and simple expressions such as `2400-2*18`.
- **Live feedback:** a shelf over the sag limit turns red.
- **Sliding doors:**
  - Leaf-overlap zones are drawn hatched over the interior, and partitions snap to overlap centres.
  - Drawer zones show the depth lost to the tracks and the rule "drawer width ≤ leaf opening".

**Sliding-door editor ("Drzwi" mode).**
- **Settings:**
  - System: Sevroll Gemini 18 or Laguna RAMA/GAMA.
  - Leaf count: auto `ceil(S/1000)`, minimum 2.
  - Track assignment.
  - Handle profile, which changes the overlap.
- **Fillings per leaf:** a vertical stack. Click to split; drag the dividing bars, which snap to shelf heights and to the same split on other leaves. Each filling gets a material: płyta, lustro, grafit, lacobel.
- **Live checks:** leaf width, filling sizes, leaf weight against the system limit, and a note that mirrors need safety film.
- **In 3D:** clicking a leaf slides it along its track, stopped by the other leaves.

**Later flows (one line each):**
- **Hinged/drawer fronts:** "paint" doors or drawers onto cells.
- **Built-ins, niche first:** step "Wnęka" takes the width at top/middle/bottom, the height left/middle/right, the depth, out-of-plumb values, and obstacles (skirting, beam, pipe, slope, sill) placed on a wall drawing. The design uses the smallest measurement minus clearance and adds fillers automatically. The 3D view shows the niche walls as translucent.

**Materials picker:**
- Swatches grouped by role (korpus, wypełnienia, plecy, półki).
- Filters by maker, type, thickness and "matching edge banding available"; search by decor code; recently used.
- Per-panel override and grain toggle in the inspector.
- A note that on-screen colours are approximate.

**Warnings:**
- **What the engine sends:** a code, parameters, the affected parts and fixes (as command lists).
- **What the UI shows:**
  - The Polish text comes from `src/i18n`.
  - Hovering a warning highlights the parts, and "Pokaż" zooms to them.
  - "Napraw" applies the fix as one undoable step, and "Ignoruj" records the acknowledgement.
- **Severity:** errors block export; warnings need confirmation.

**Price:**
- A table split into boards, edge banding, services (cutting, banding, hinge cups, grooves), hardware and sliding doors, net and gross.
- The price list is editable per cutting-service profile.
- The total shows "~" until the sheet layout finishes.

**Export centre:**
- Outputs grouped by recipient, with options per output: cutting-service profile, A4/A3/plotter, DXF on/off, door path a/b.
- A validation panel for the service's rules: minimum and maximum part size, edge banding.
- Previews and single-file downloads, then "Pobierz paczkę ZIP" and a "Co dalej?" checklist.

ZIP contents (file names kept ASCII so Windows unzips them cleanly):
```
00_PRZECZYTAJ_MNIE.txt   which file goes to whom, print at 100 %, unverified catalogue items
01_hurtownia_plyt/       formatki.xlsx (sheet per material+thickness), formatki_<dekor>_<gr>.csv, rozkroj_podglad.pdf, etykiety.pdf
02_drzwi_przesuwne/      a_zamowienie_na_wymiar.pdf+.csv   b_profile_tory_wypelnienia.xlsx (1D bar layout)
03_szklarz/              lustra.csv
04_okucia/               lista_okuc.xlsx+.csv (codes, quantities, alternatives, verified flag)
05_wiercenie/            karty_wiercen.pdf, szablony_1do1.pdf, dxf/<ID>.dxf
06_montaz/               instrukcja_montazu.pdf
07_projekt/              projekt.json, podglad.png
```

**Universal cut list (the cutting service is unknown).**
- **Columns:** Lp; ID; Nazwa; Moduł; Materiał; Gr; Długość gotowa; Szerokość gotowa; Długość cięcia; Szerokość cięcia; Ilość; Słoje; D1; D2; S1; S2; Legenda; Obróbki; Uwagi.
- **Editable cutting-service profile:** sheet size, kerf, trim, minimum part, edge notation (D1–S2, PRO100, Forpłyt or eRozrys), units, CSV format.
- **Watch out:** a legend cell must never start with `=`, `+`, `-` or `@`. The PRO100 `=`/`-` edge marks would otherwise become Excel formulas.

## 3. 3D viewer

**Pipeline: one scene builder, used everywhere.**
1. `Design → buildSceneModel()` is pure code in `src/render/scene`. It outputs plain data per part: stable ID, placement, material key, edge banding per face, hinge/slide data, explode direction, hole positions and anchor points.
2. An imperative three.js `FurnitureBuilder` turns that into meshes. It only rebuilds parts whose IDs changed, and caches geometry by size+grain and materials by decor+style.
3. R3F mounts the result with `<primitive>`. R3F/drei supply the canvas, CameraControls, pointer events (clicks bubble up to the primitive; the part ID is in `e.object.userData`), `<Html>` dimension labels and ContactShadows (`frames={1}`).
4. The same builder feeds the offscreen renderer for instruction images, so the app and the PDF look the same.

**Units:** the engine works in mm. The scene root is scaled by 0.001, so lights and controls behave as normal (metres).

**Panels:**
- Boxes with mm-based texture coordinates, rotated to follow the grain.
- Each face has its own material: banded edges show the banding colour, and unbanded edges show raw chipboard.
- "Obrzeża" mode colour-codes 0.8 mm and 2 mm banding.
- Each panel has outline edges; print renders use thick lines (`LineSegments2`).

**Materials:**
- Standard material with a tinted CC0 grain texture.
- Mirrors: metalness 1, roughness 0.05, reflecting a `RoomEnvironment` studio.
- Aluminium profiles and tracks are simple boxes.

**Interaction:**
- Hover tints the part and shows a tooltip such as "B1 Bok lewy 2400×650".
- Selection gets a thick accent outline.
- Clicking a door, leaf or drawer opens or slides it, and "Otwórz wszystko" opens everything.
- Motion is smoothed per frame, and the canvas only redraws when something changes (`frameloop="demand"` + `invalidate()`).

**Exploded view:** a slider. Directions come from the engine; the fallback moves each panel away from the carcass centre.

**Holes:** one instanced mesh per diameter class (Ø5, Ø7/10, Ø8, Ø15, Ø20, Ø35). They show as dark discs, with depth cylinders in X-ray mode, coloured by purpose.

**Camera presets:**
- Przód (orthographic), 3/4, Bok, Góra, and Wnętrze (doors hidden).
- "Dopasuj" fits the selection.
- The camera can't go below the floor.

**Performance:**
- About 150 meshes, roughly 300 draw calls.
- Only changed parts are rebuilt; pixel ratio capped at 2; removed objects are disposed.
- While dragging, only the dragged preview moves. The full rebuild happens on release, or at most every 50 ms.

**Clothes preview:** low-poly hangers and folded stacks, after M1.

## 4. 2D drawings (`src/drawings`, pure code)

**One drawing format, three outputs.** Drawings are built from simple primitives: lines, polylines, rectangles, circles, arcs, text, dimension lines (linear, ordinate, chained), leaders, hatching, symbols and layers. From that:
- `toSvgString()` feeds UI previews and pdfmake.
- `<DrawingView>` renders it in React with interactive overlays.
- `toDxf()` writes one DXF per panel in mm. Layer names such as `OUTLINE`, `DRILL_V_D5_Z12`, `DRILL_H_D8_Z30` and `GROOVE_W4_Z6` can be changed per profile.

**Rendering details:**
- Arrowheads are drawn as shapes, not SVG markers, which converts more reliably to PDF and DXF.
- Text widths come from a Roboto width table generated at build time, so labels can be placed without a browser.

**Drawings produced:**
- Elevations: front, interior, side section, doors with filling sizes.
- Cutting diagrams from the sheet layout.
- **A drilling card per panel:**
  - **Header:** outline, ID, name, material, finished size, grain arrow.
  - **Edge banding:** banded edges drawn thick with D1/D2/S1/S2 and band type.
  - **Orientation:** a marked **reference corner (0,0)** and "Widok od strony A".
  - **Other faces and edges:** holes on side B are dashed with "odwróć płytę"; edge views show holes drilled into the panel edge.
  - **Dimensions:** measured from the origin. System 32 rows are collapsed ("12× co 32").
  - **Hole table:** number, Ø, depth or "na wylot", X, Y, side, purpose, tool.

**1:1 drilling templates:**
- **Template types:** holes are grouped into zones, giving corner templates (confirmat/minifix sets), strip templates (System 32 rows, drawer slides) and hinge/handle templates.
- **No duplicates:** identical patterns print once, with "użyj dla B1, B2, P1".
- **Paging:** tiled on A4 (printable area 190×277 mm) with 10 mm overlap, registration crosses and tile codes.
- **On each template:**
  - The reference edges are drawn thick with "przyłóż do krawędzi D1".
  - Each hole has a crosshair, a 1 mm dot to mark with an awl, and its diameter circle.
- **Print check:** every page carries a 50×50 mm calibration square, a 100 mm ruler and "Drukuj 100 % / Rzeczywisty rozmiar".
- **Plotter option:** one large page per panel.

## 5. Assembly instructions

**Rendering (main thread):**
- `renderSteps(sceneModel, assemblyPlan)` uses one offscreen WebGL renderer at 2000×1500, one step at a time, with a progress bar.
- It outputs a PNG plus the 2D screen positions of each part and hardware item. These are passed to the export worker.

**Image style:**
- Line art: light grey fill, black outlines.
- New parts tinted with a thick outline; earlier parts ghosted; later parts hidden.
- Orthographic camera from the engine's hint, keeping the previous view when the hint repeats.
- New parts drawn shifted along their insertion direction.

**Overlays:**
- Callouts, quantities and arrows are **vector SVG drawn on top of the PNG**, so they stay sharp and use the Polish font.
- Orientation cues (banded edge, hole side) prevent boards being fitted upside down.

**PDF (A4 portrait):**
1. Cover: render, dimensions, tool icons, "2 osoby" and wall-fixing icons.
2. Safety and workspace page.
3. Inventory: part thumbnails with labels and counts, and hardware **drawn at 1:1** from the parametric symbols, with "skala 1:1 przy wydruku 100 %".
4. Steps, 1–2 per page: number, image, "Potrzebujesz" box, tools, warnings such as "sprawdź przekątne".
5. Final page: wall fixing and door adjustment.

All pictograms are our own, not IKEA's.

## 6. Folder structure, boundaries, workers

```
.github/workflows/ ci.yml  update-snapshots.yml  nightly.yml
docs/ research/ adr/ glossary.md
fixtures/ projects/G1-szafa-przesuwna.json …   golden/G1/… (approved outputs)
public/ fonts/ textures/(CC0)
scripts/ check-licenses.ts  check-bundle-size.ts  gen-font-metrics.ts
e2e/ specs/  __screenshots__/
src/ core/         engine (designed separately; zod only)
     catalog/      decors, edge bands, hardware (verified flag), door systems, service profiles, price lists
     nesting/      Nester interface, adapters, vendor/wood-cutting-optimizer/
     i18n/         pl.ts, Polish plurals (Intl.PluralRules), number/length formatting, warning texts
     drawings/     ir/ svg/ dxf/ dims/ sheets/ templates/ symbols/ metrics/
     render/scene/ Design → SceneModel (pure)
     render/three/ builder, caches, holes, StepRenderer
     export/       csv/ xlsx/ pdf/ zip/ readme/ package.ts
     workers/      export.worker.ts  nesting.worker.ts
     persistence/  IndexedDB store, file envelope + migrations, share-link codec
     state/        store, slices, commands/, selectors
     ui/           shell, steps/, inspector/, viewport3d/, viewport2d/, warnings/, price/, export-center/, components/ui/
```

**Who may import whom:**
- `core` imports nothing.
- `catalog` and `nesting` → `core`.
- `i18n` → `core`, `catalog`.
- `drawings` → `core`, `catalog`, `i18n`.
- `render/scene` → `core`, `catalog`.
- `render/three` → `render/scene` + three.
- `export` → `core`, `catalog`, `nesting`, `i18n`, `drawings`.
- `persistence` → `core`, `catalog`.
- `state` → `core`, `catalog`, `persistence`, `i18n`.
- `ui` → everything.

**How it's enforced (no tools that need the old TS API):**
1. **TypeScript project references:**
   - `tsconfig.pure.json` covers `core`, `catalog`, `nesting`, `i18n`, `drawings` and `render/scene`, with `lib: ["ES2024"]` and no DOM types.
   - `tsconfig.worker.json` covers `export` and `workers`, adding the WebWorker library.
   - `tsconfig.app.json` covers the rest, with DOM and `types: ["vite/client"]`.
   - `tsconfig.node.json` covers configs, scripts and e2e.
   - Importing from a project that isn't referenced fails with error TS6307.
2. **Biome overrides** (`noRestrictedImports` patterns, available since 2.2):
   - The pure folders may not import `react*`, `three*`, `@react-three/*`, `zustand*`, `idb-keyval`, `@/ui/*` or `@/state/*`.
   - `noRestrictedGlobals` bans `window`, `document` and `localStorage` there.
3. **Tests:** the pure folders run in a plain Node test environment, so any DOM use fails.

**Threads:**
- **Engine:** runs on the main thread, synchronously, re-running only when the project changes. Target is under 5 ms for G1, measured with `vitest bench`. It's pure, so it can move to a worker if it gets slower.
- **Nesting:** 2D sheets and 1D bars run in a worker, 300 ms after the last change.
- **Export:** pdfmake, XLSX, DXF and ZIP run in a module worker; the step images come from the main thread.
- **Spike in M0:** pdfmake inside a worker. Old versions needed a small `self.window` stub; the fallback is the main thread with a progress dialog.
- **Code split:** the shell, the 3D chunk, and the export worker, which alone loads pdfmake and fonts.

**State:**
- `project` is undoable via zundo (only that slice, 200 steps, change detected by reference thanks to immer).
- `ui` holds step, view mode and selection.
- `transient` holds drag previews outside the undo history; a drag commits once on release.
- `design` is computed from the project on demand.
- Commands are pure functions `(project, args) → project` in `state/commands`.

**Saving:**
- Autosave to IndexedDB 1 s after each change, with `navigator.storage.persist()` and a backup export.
- The saved file is wrapped as `{format, schemaVersion, catalogVersion, appVersion, project}`, passed through a chain of migrations, then validated with zod.
- Share links open as a new, unsaved project.
- No router and state only in the URL hash, so any static host works later.

## 7. Testing and CI

**Unit tests (Node):**
- core, catalog, and the cutting-optimiser checks.
- SVG drawings compared against saved `.svg` files, so changes show as readable diffs in PRs.
- CSV checked byte by byte: BOM, CRLF, `;`, decimal comma.
- XLSX unzipped and its XML checked.
- PDF checked with pdfjs: page count, exact A4 size, extracted text contains "Zażółć gęślą jaźń", and the calibration square measures 141.73 pt (50 mm).

**Property-based tests (fast-check):**
- Cutting-optimiser rules.
- Split then merge returns the original, and sizes add up.
- Share-link and saved-file round trips.
- CSV escaping round trip.
- Migrations can be re-run safely.

**Golden outputs:**
- For each reference design (G1 first): cut-list CSV, hardware list, warning codes, step list and key SVGs stored under `fixtures/golden/`, so every change shows in the PR diff.
- Outputs must be reproducible: injected clock, stable IDs and sort order, fixed PDF date.

**Component tests:** Vitest browser mode in real Chromium for the 2D editor. It needs SVG coordinate maths and pointer capture, which fake DOMs lack.

**End-to-end (Playwright):** preset → dimensions → partition → rail → door fillings → fix a warning → export ZIP (download, unzip, check file list and CSV) → open the share link in a fresh browser → reload restores the autosave.

**Visual checks:**
- **Setup:** a dev hook `/?fixture=G1`; wait for `[data-scene-ready]`; 1440×900, pixel ratio 1, animations off.
- **What's captured:** 3D presets (front, 3/4, doors open, exploded), the 2D modes, a drilling card and the instruction step images.
- **Chromium flags:** `--use-gl=angle --use-angle=swiftshader-webgl --enable-unsafe-swiftshader` (software WebGL; only for our own trusted test pages).
- **Allowed difference:** 0.2 % for SVG, 1 % for WebGL.
- **Baselines:** **only created in the Linux Docker image** `mcr.microsoft.com/playwright:v1.65.2-noble`. On Windows, visual tests are skipped unless run in that image.

**CI workflows:**
- **`ci.yml`** runs on PRs and on main, cancelling superseded runs. Jobs:
  1. **`verify`:** install with `--frozen-lockfile`, `biome ci`, `tsc -b`, `vitest run --coverage`, licence check, `vite build` with a bundle-size budget.
  2. **`e2e`:** runs in the Playwright container against `vite preview`, and uploads the report and diff images if it fails.
- **`update-snapshots.yml`:** started by hand; commits new baselines to the PR branch.
- **`nightly.yml`:** build and unit tests on windows-latest (to match the local machine) plus a dependency audit.
- **Dependency updates:** grouped. three, @types/three, R3F and drei update together; React stays at `~19.3`.

**Merge rule (the agent merges its own PRs):**
- Squash-merge only after `gh pr checks --watch` is all green.
- New visual baselines only come from the update workflow, and only after the agent has looked at the expected, actual and diff images.
- Required checks on private repos may need a paid GitHub plan. If they aren't available, the rule is enforced by this procedure, so don't rely on `gh pr merge --auto`.

## 8. Build order (sliding-door wardrobe first)

**M0, setup:**
- Repo, CI, tsconfigs and Biome boundaries, screen layout, store with undo, saving, catalogue skeleton, the pdfmake-in-worker spike.
- **The G1 reference design:**
  - 2000×2400×650, 2 leaves on Sevroll Gemini 18.
  - One partition under the leaf overlap.
  - Left column: shelf plus long-clothes rail.
  - Right column: shelves plus 2 internal drawers.

**M1, G1 end to end** (every PR adds tests and golden outputs):
1. **Thin end-to-end slice:** dimensions → Design → 3D panels → universal CSV/XLSX with the profile editor → ZIP skeleton with README.
2. **Interior editor:** columns, shelves, rails, internal drawers, System 32 snapping, overlap zones, plus warnings and fixes.
3. **Sliding doors:**
   - Editor and 3D: system choice, leaves, fillings, sliding in 3D.
   - Exports: path (a) made-to-measure order, path (b) profiles, tracks and fillings with the 1D bar layout, and mirrors as a separate file for the glazier.
4. **Totals:** sheet layout in the worker, price breakdown, hardware list.
5. **Drilling:** drilling cards, 1:1 templates, DXF.
6. **Assembly:** instructions PDF.

**Later:**
- **M2:** hinged doors with the front editor; chests of drawers and TV units.
- **M3:** built-in niche flow.
- **M4:**
  - Clothes preview and the 3D hole close-up.
  - Static hosting / PWA.
  - CNC (MPR) export.
  - 3D-printable jigs.

**What the UI needs from the engine:**
- **Parts:**
  - Stable IDs and labels (B1…).
  - Each panel's local frame with sides A/B and a reference corner.
  - Banding per edge with type.
  - Holes with side or edge, diameter, depth and purpose.
- **Editing aids:**
  - `snapGuides`: System 32 rows per column, overlap centres, ergonomic heights.
  - Warnings with code, parameters, affected IDs and fix commands.
- **3D and instructions:**
  - Animation data: hinge, track and slide range.
  - Explode directions.
  - Per-step camera hints, insertion directions and a two-person flag.
- **Outputs:**
  - Cut rows with finished and cut sizes.
  - Nesting input with grain flags.
  - Sliding-door outputs for paths (a) and (b).
- **Reproducibility:** output must be deterministic, with no clock or random values.

### Critical Files for Implementation
These don't exist yet; they are the files to create first.
- fixtures/projects/G1-szafa-przesuwna.json
- src/render/scene/buildSceneModel.ts
- src/drawings/ir.ts
- src/export/package.ts
- .github/workflows/ci.yml

Input research: docs/plan-wdrozenia.md

**Sources:**
- [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)
- [InfoWorld: Go-based TypeScript 7.0 arrives](https://www.infoworld.com/article/4196378/go-based-typescript-7-0-arrives.html)
- [Biome noRestrictedImports](https://biomejs.dev/linter/rules/no-restricted-imports/)
- [Biome noImportCycles](https://biomejs.dev/linter/rules/no-import-cycles/)
- [Biome configuration](https://biomejs.dev/reference/configuration/)
- [pdfmake 0.3 SVG](https://pdfmake.github.io/docs/0.3/document-definition-object/svgs/)
- [pdfmake migration](https://pdfmake.github.io/docs/0.3/migration-from-0.1/)
- [shadcn Vite install](https://ui.shadcn.com/docs/installation/vite)
- [Announcing Vite 8](https://vite.dev/blog/announcing-vite8)
- [Vite migration](https://vite.dev/guide/migration)
- [Chromium SwiftShader](https://chromium.googlesource.com/chromium/src/+/da170c2267b2201954efe1c8fa5d2d89ab09f7bf/docs/gpu/swiftshader.md)
- [Intent to Remove SwiftShader fallback](https://groups.google.com/a/chromium.org/g/Blink-dev/c/yhFguWS_3pM)
- [Playwright v1.49 headless changes](https://github.com/microsoft/playwright/issues/33566)
- [GitHub rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)
- [GitHub plans and protected branches discussion](https://github.com/orgs/community/discussions/72725)
- [pdfmake worker gist](https://gist.github.com/leedongwei/6015450165b70a32b72cdebc073714ab)
- [Nagatani/wood-cutting-optimizer](https://github.com/Nagatani/wood-cutting-optimizer)
- [rmzlb/gomory](https://github.com/rmzlb/gomory)
- [tyschroed/guillotine-packer](https://github.com/tyschroed/guillotine-packer)
- [Manwe-777/furniture-designer](https://github.com/Manwe-777/furniture-designer)
- [dxfjs/writer](https://github.com/dxfjs/writer)

