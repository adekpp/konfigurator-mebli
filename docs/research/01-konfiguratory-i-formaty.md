# Research 01 — konfiguratory, programy meblarskie, formaty hurtowni

> Przegląd konsumenckich i profesjonalnych konfiguratorów, formatów list formatek polskich hurtowni oraz projektów open source.
>
> Raport źródłowy w języku angielskim, przygotowany podczas researchu 2026-12-04 (agent badawczy, WebSearch/WebFetch).
> Polskie streszczenie i decyzje: `docs/plan-wdrozenia.md` (załączniki A–C) oraz `docs/adr/`.
> Wartości oznaczone [!], [?] lub UNVERIFIED wymagają weryfikacji przed użyciem w produkcji (flaga `verified: false` w katalogu).

---

# Furniture configurator landscape: products, UX patterns and output formats (PL/EU, as of 2026-12-04)

`[n]` refers to the numbered source list at the end. A source marked `(s)` was read only through a search-result snippet because the page blocked direct fetching or was unreachable. **UNVERIFIED** marks a claim I could not confirm.

**Key finding:** two Polish products already do almost exactly what you plan, and they are your closest competitors:
- **Meble BIS** sells a 29 zł design-file package. It contains the parts list, cutting layouts, hardware list and labels, drilling cards, MPR and DXF files, CSVs for online cutting orders, and assembly instructions [18].
- **Tektonis** sells similar PDF/CSV/DXF packages for 9 zł per piece, or 99 zł/month for a CAD plan that adds MPR/CIX export [19].

---

## 1a. Consumer configurators

| Product | Body definition | Interior catalog | Doors / fronts | Constraints enforced | Views | Customer outputs |
|---|---|---|---|---|---|---|
| **IKEA PAX** | Fixed frames: W 50/75/100, H 201/236, D 35/58 cm [6] | KOMPLEMENT rails, shelves, drawers; real sizes differ from nominal [6] | Hinged or sliding. Sliding doors come in pairs for frame runs of 150/200 cm or multiples [6] | Ceiling clearance +1 cm (hinged) / +4 cm (sliding). Lighting accessories are added automatically [6] | 3D "virtual room" [6] | Product list to cart; design code that changes on edit and is kept ~1 year [7](s). Instructions are per product, not per design |
| **IKEA PLATSA/BESTÅ** | Module catalog, e.g. PLATSA 60×40×120 [8] | Modules | Modules | Catalog-bound | 3D with tips [7] | Planner code [7] |
| **Tylko (PL)** | Sliders. Original line: W 30–450 cm in 1 cm steps. Edge wardrobe: W 40–600 cm, H presets up to 238 then custom to 360, D 27/36/45/60 [5](s). Each "style" is varied by a "density" parameter that changes column count and proportions [5](s) | Rails, drawers (fixed heights), shelves, door-triggered lighting [5](s) | Doors/drawers per segment; their positions are constrained [5](s) | Required ceiling height shown per product [5](s) | Web 3D + AR app [3][4] | A personalised picture manual per order, **auto-generated (company claim)** [1](s). Numbered boxes [2](s)[3]; colour-coded click connectors, no tools needed [3] |
| **Mycs** | 50/100 cm frames combined up to 504 cm [9](s) | Shelves at any height [9](s) | Optional hinged/sliding [9](s) | — | — | **UNVERIFIED** (site unreachable) |
| **Pickawood** | Up to 6 m W × 3 m H [10](s) | Rail 50 mm below shelf, 32 mm hole system, internal drawers, garment lift for columns 75–115 cm [10] | Click a compartment to set its door or drawer; surface-mounted or inset; mirror option [10] | Front adds 2 cm depth; back panel takes 2 cm; internal drawers lose 5 cm width (sliding) or 10 cm (hinged) [10] | 3D | Quote/order |
| **deinSchrank** | W/H/D in cm; shapes: straight, slope left/right/back, corner, free [11] | Choose counts of rails, drawers, shelves [11] | Door, drawer, flaps, panel; sliding-door fillings [11] | — | 3D | Downloadable instructions, which reviewers call generic [11] |
| **Schrankwerk / Schrankplaner** | Niche-based; measuring guide says the unit must be ≥3 cm smaller than the niche all round [12] | — | — | — | — | Reviews: every part numbered, assembly order described [12] |
| **meine möbelmanufaktur** | 5 steps: type → dimensions → exterior → interior → material [13]. Measuring guide: smallest of 4 readings, minus 6 cm W and 3 cm H [13] | Interior step | Sliding doors offered | "Only logical, safe changes possible" [13] | 3D from all sides | Free expert check with drawings after ordering [13] |
| **Formify** | **UNVERIFIED: no such company found.** Nearest match: Dessine Ton Meuble (FR) with mm-precise columns [14] | Shelves, drawers, doors | — | 2 experts check each order [14] | Exact 3D | Interactive 3D manual per piece, viewable while designing; parts numbered and oriented [14] |
| **Komandor Designer (PL)** | Web + iOS/Android: size, colours, interior [15](s) | "Clothes" fill preview [15](s) | Sliding (Kallisto system: leaf W 400–1400 mm, H 1800–2750 mm, ≤50 kg [16]) | — | 3D + AR [15](s) | Sent to a showroom for quote; no automatic price [15](s) |
| **Superszafy (PL)** | Opening W/H in cm, optional photo [17] | — | 1–6 leaves; profile finishes with surcharges [17] | Out-of-range sizes go to support [17] | Visualization | Leaf W/H and track length; cart; delivery in 14 days [17] |
| **Goryniak (PL, "WaCaDe 3D")** | W 90–500, H 100–280, D 35–90 cm; number of sections; side/top/plinth/back options [18a] | Interior step | Sliding; profile colour +50/+120/+150 zł per door [18a] | Dimension ranges | 3D; click a door to slide it, drawers pull out [18a] | Running gross price; quote or measurement request [18a] |
| **Meble BIS (PL)** | mm precision: W 100–2800, H 100–2700, D 150–1000. Cell grid (default 3×4) with merge; setbacks per element; obstacles (sill, beam, pipes) [18] | Shelves, drawers, internal drawers, rail, removable shelves, shelf stiffeners [18] | Overlay/inset doors and flaps, mirror, sliding; hinge and runner grade; auto-fill presets [18] | Warnings when a front is too wide or a shelf too long [18] | 3D to scale | 29 zł ZIP (see §3/§4) [18] |
| **Tektonis (PL)** | Start from location: niche/wall/L/U/slope. Uneven walls via 3 readings [19] | Shelves, rails, drawers | Sliding or hinged | Live warnings in its kitchen tool [19] | 3D with clothes, lighting, dimension lines; AI render [19] | PDF drawings; cut list with edge banding and grain; CSV; drilling (CSV/DXF); layouts; front list [19] |
| **FoXma (PL)** | Presets or W/H/D; placement in a room [20] | Shelves, dividers, rails, drawers | Hinged; sliding shown only as illustrative [20] | Cut lists only for supported constructions [20] | 2D + 3D | Parts lists with edge banding; free account needed [20] |
| **Castorama Atomia** | Modules; heights in multiples of 37.5 cm; 600+ ready layouts [21] | Drawers, baskets, rails | Hinged/sliding | Catalog-bound | Planner | Email summary [21] |
| **raumplus** | Room W/H/D [22] | Shelves, drawers, rails | Door count, panels, number of glazing bars [22] | — | Image + AR [22] | Dealer quote [22] |

## 1b. Professional / semi-pro tools

| Tool | Parametric model / hardware rules | Deliverables |
|---|---|---|
| **PRO100 (Ecru, PL)** | Builds furniture from individual boards using libraries; reports update with every change [26] | Parts list ("lista formatek") where "-" or "=" next to a dimension means 1 or 2 banded edges along it [27](s); reports export to CSV/TXT [27](s). Companions: CUT100 optimizer, PRO100 CNC; imports Blum BXF [26]. Ecru's Nowy Rozkrój adds labels and gross/net cutting depending on edgebander [26] |
| **Polyboard** | Dimension-driven; construction preferences (overlaps, recesses, edging); rule-based automatic hinge/slide machining; Blum/Hettich/Häfele/Grass libraries [28] | Per-part plans with machining, edging and cut angles; cost report; hardware .txt export; CSV for panels and bars; DXF/3DS; barcode labels; post-processors for Homag/Biesse/SCM/Felder (Pro PP edition) [28] |
| **OptiCut** (Polyboard's partner optimizer) | — | CSV columns: Material, Quantity, Reference, Height, Width, Grain (−1/0/1/2). Edging is subtracted to give net cut size; overlength per edge [29] |
| **Optimik** (SK; you listed it with Polyboard, but it is separate) | — | CSV/TXT templates with EdgeCodeT/R/B/L, EdgeThick*, EdgeChangeDim (Y/N), Grain 0/1/2 [30]. Can load eRozrys board/edge databases [42] |
| **imos iX** | An "article" is a parameterised product whose script derives parts and CNC data; connector files auto-place fittings [31] | Bill of materials, DXF/MPR, barcode labels [31] |
| **Cabinet Vision** | Assembly Method Wizard + User Created Standards scripts [32] | 150+ reports; assembly/elevation/part sheets [32](s) |
| **Mozaik** | Cabinet library | Cut-list editor with selectable columns; assembly sheets; labels add-on; optimizer. G-code only in the CNC tier [33] |
| **Woodwork for Inventor** | Hardware library places fittings and their holes automatically [35](s) | Bill of materials with edge position/thickness, grain and overlaps (XML); part drawings with banding legends; CAM and nesting modules [35](s) |
| **SketchList 3D** | Board-based, plus a cabinet wizard | Cut lists, layouts, drawings; ~$250 [34](s) |
| **KD Max / Cabinet Planner** | **UNVERIFIED** (marketplace listings only): KD Max gives quotes and working drawings; Cabinet Planner gives parametric layouts and nesting [36](s). eRozrys ships import templates for Pro100 and KD Max [42] | — |
| **OpenCutList** (SketchUp) | Parts are SketchUp components; edge banding is a material applied to side faces [37] | Columns `cutting_*`, `bbox_*`, `edge_xmin/xmax/ymin/ymax`, `face_zmin/zmax`; CSV (tab/comma/semicolon, with BOM) or XLSX; cutting diagrams, labels, exploded views, SVG/DXF [37] |
| **CutList Optimizer** | — | Grain h/v/none; edging all/long/short/none; kerf; labels; cut-sequence mode [38] |
| **MaxCut** | — | CSV import with column mapping; rows typed as panel/hardware/edging [39](s) |
| **Blum Cabinet Configurator** | Cabinet dimensions, drag-drop interior, fittings | BXF file with cut sizes and drilling positions; assembly overview; parts list sent to a distributor's shop [40] |
| **CAD Projekt wardrobe module (PL)** | Parametric cells; arc/wave sliding-door divisions; automatic error list with fix hints [25] | Client and factory reports with automatic part drawings; parts CSV to CAD Rozkrój; exploded view [25] |

---

## 2. Top 15 ideas worth copying (priority order)

1. **Cell-grid interior editor** with merge/split and drag-to-paint elements (Meble BIS [18]); elements that refit automatically when cells change (CAD Projekt [25]).
2. **Live rule engine with warnings and fix hints**: front too wide, shelf too long (Meble BIS [18], CAD Projekt [25]). Also auto-add required accessories, as IKEA does for lighting [6].
3. **Niche-first start**: pick the location, enter several measurements, and deduct installation clearance automatically (Tektonis [19], meine möbelmanufaktur −6/−3 cm [13], Schrankwerk ≥3 cm [12]).
4. **Obstacles and setbacks**: sill, beam, pipes (Meble BIS [18]).
5. **Click to open/close doors and pull drawers** (Goryniak [18a]).
6. **Dimension lines and a 2D elevation view** (Tektonis [19], FoXma [20]).
7. **Auto-fill presets** such as "doors everywhere" or "drawers at the bottom" (Meble BIS [18]); starting presets (FoXma [20], raumplus [22]).
8. **Split live price**: cutting/material vs hardware vs workshop (Meble BIS [18], Tektonis [19]).
9. **Clothes and lighting preview** to judge capacity (Komandor [15](s), Tektonis [19]).
10. **No-account saving**: design stored in URL + local storage, shareable link (Meble BIS [18]); IKEA-style design code [7].
11. **Personalised step-by-step manual**, viewable before purchase, with numbered parts/boxes and colour-coded connectors (Tylko [1][3], Dessine Ton Meuble [14], Schrankplaner [12]). This avoids deinSchrank's "generic manual" complaints [11].
12. **File package with a "which file goes to which shop" guide** (Meble BIS ZIP folders `01-lista-formatek … 06-viyar` [18]).
13. **Check the shop's rules before export**: minimum cuttable/bandable size, banding format (the open-source Furniture Designer does this [gh]; meble.pl publishes its limits [41]).
14. **Edge-banding and grain view** (Furniture Designer [gh]; meble.pl grain options [41]).
15. **Sliding-door module**: 1–6 leaves, output of leaf width/height and track length, glazing bars and fillings, profile-colour surcharges (Superszafy [17], raumplus [22], Goryniak [18a]). Enforce system limits such as Kallisto's [16].

---

## 3. Recommended cut list for Polish cutting services

**What shops expect (verified):**
- **Dimensions are usually the finished size including edge banding** ("wymiar brutto"): Forpłyt [43], Korner (tolerance 1 mm) [45], Remontex [46], Meble BIS [18]. Software often converts to net cut size instead: OptiCut [29], Optimik's EdgeChangeDim [30], Ecru gross/net modes [26]. Worked example: a part finished at 720×560 mm with 2 mm banding on one long edge is cut at 720×558 mm [47].
- **The first dimension ("Długość") runs along the grain** [42][43][48][50]. A grain flag is common: Forpłyt "Ważność słoja" 1/0 [43]; meble.pl 0/1/2 [41].
- **Each edge is marked separately**: two along the length, two along the width [47].
- **One decor per order** at Forpłyt [43]; eRozrys splits an import by material code [42].
- **Units vary**: Forpłyt uses cm [43], most others mm [41][44].
- **CSV format**: meble.pl's sample is UTF-8, `;` separated, CRLF [41].

**Which formats matter most:**
- **eRozrys** (vendor NCS) imports XLSX/CSV with user column mapping and ready templates for Pro100/KD Max [42]. It is used by DLH, B-Krang, Merkury Sieradz and formatowanie.net [52][50][57][49].
- **meble.pl** imports PRO100-style CSV, but only for wholesale accounts [41].
- Some shops use another system, **e-Rozkroje** (Walker, WIP Rumia) [44][60]. Its vendor is **UNVERIFIED**.

**Recommended columns** (one CSV/XLSX sheet per material and thickness, all sizes in mm):

`Lp; ID_etykiety; Nazwa; Moduł; Materiał(kod dekoru); Gr; Długość(gotowy, wzdłuż słojów); Szerokość(gotowy); Ilość; Słoje(1/0); D1; D2; S1; S2; Legenda obrzeży; Cięcie_Dł×Szer(netto); Obróbki_CNC; Plik_CNC; Uwagi`

Two example rows:
```
1;SZ1-BL;Bok lewy;SZ1;Egger W1000 ST9;18;2380;580;1;1;A;;A;;A=ABS 22×0,8 W1000;2379,2×579,2;KONF×4, PIN32-2rz;SZ1-BL.mpr;
2;SZ1-F1;Front drzwi;SZ1;Egger H1145 ST10;18;2376;496;2;1;B;B;B;B;B=ABS 22×2 H1145;2372×492;ZAW35×4;SZ1-F1.mpr;para L/P
```

**How the edge notation works:**
- `D1`/`D2` are the two edges parallel to Długość; `D1` is the visible or front edge.
- `S1`/`S2` are the two edges parallel to Szerokość; `S1` is the top.
- Each cell holds a code from the legend (empty = no banding). The legend uses Polish width/thickness notation, e.g. "22/1", which also appears in price lists [51][53].
- Banding a D edge reduces the cut **width**; banding an S edge reduces the cut **length**. Hence row 1's 2379.2×579.2 mm. Shops that pre-mill edges apply their own allowance, which is why they prefer finished sizes.

This format converts without loss into each shop's notation:

| Target | Notation |
|---|---|
| PRO100 / meble.pl | "=" = both edges, "-" = one edge, next to the dimension [27](s)[41] |
| Korner paper form | 1 or 2 strokes beside the dimension [45] |
| Forpłyt | 4 columns of 1/0 (length/width/length/width) [43] |
| Walker | "Okleina PCV" column after each dimension [44] |
| eRozrys | front/back/left/right, each with thickness + exists 0/1 + code; front = the long edge nearest the operator [42] |
| Optimik | EdgeCodeT/R/B/L [30] |
| OpenCutList | `edge_ymin`, `edge_ymax`, `edge_xmin`, `edge_xmax` [37] |

Keep D1/D2 identity internally. The "-" notation drops *which* edge is banded, but hinge and drilling orientation need it.

**Shop parameters:**
- **Trim**: meble.pl trims 15 mm per sheet edge by default; 10 or 5 mm costs +24.72 zł, no trim is free [41]. Typical sheet is 2800×2070 mm [47].
- **Tolerance**: ±1 mm [45][57]; ±0.1 mm claimed by one shop [48].
- **Minimum part size**: meble.pl 100×240 mm, maximum 2500×1200 mm [41]. Other shops: **UNVERIFIED**.
- **Kerf** (saw-blade width): Polish shops don't publish it (**UNVERIFIED**). Reference values are 2.8–4.4 mm from a plastics cutting service [59] and 2–3.5 mm in an open-source optimizer [gh]. Make it configurable.

**Prices (zł net unless stated):**

| Item | Prices found |
|---|---|
| Cutting | 3.00/mb (Komandor Poznań) [51]; 5.15 per part (DLH, valid from 02/2026) [52]; 42 per board (Mebrandt) [53]; 3–12 per straight cut at Castorama (third-party estimate) [55] |
| Edge banding | PCV 22/1 4.64, 22/2 4.50, 45/2 8.64 per mb [51]; ≤19 mm 5.15, >19 mm 9.90 per mb [52]; 22/1 3.10, 42/2 6.00 per mb [53] |
| Hinge-cup hole | 2.50 [53], 3.50 [51], 5.00 gross [18], 6.00 [52] |
| HDF back-panel groove | 5–7/mb [51][52] |
| Dowel hole | 2.00 [51] |
| Minifix/rafix fitting | 4.00 [51] |
| Order write-up | 2%, minimum 60 zł (Komandor) [51] |

---

## 4. What cutting services also do, and how it's ordered

- **Drilling**:
  - Forpłyt: a dropdown "Wiercenie 2–5 otworów pod zawiasy ver.1–4"; positions are then filled in on a separate "RYSUNKI" sheet [43].
  - formatowanie.net: only a Blum 35 mm 110° hinge at X 22.5 / Y 100 / Z 13 mm [49].
  - woodconnect: System 32 patterns; you "mark the drilling scope" [48].
  - Confirmat, minifix, dowel and shelf-pin drilling: Płyciarz, Remontex [58][46].
  - meble.pl requires all edges banded for online drilling [41].
- **Grooves and rebates**: standard groove/rebate for the HDF back panel [43][49]; LED profile grooves; handle routing [51][52].
- **Shapes**: radius, L-cut, bevel, circle. Forpłyt's minimum radius is 15 cm without banding and 25 cm with banding [43]. Custom shapes are sent as DXF/DWG at 1:1 in mm with a closed outline [41][47].
- **CNC files**: MPR (woodWOP), layered DXF, CIX (Biesse) [18][19][31]. eRozrys has parametric predefined CNC shapes plus attachments [42].
- **Other**: thickening by gluing panels [51][53], worktop joints [52], pallet packing [52].
- **DIY stores** (Castorama, Leroy Merlin): straight cuts only, material must be bought in store, no published rates. Leroy Merlin reviews mention ragged edges and up to 2 mm error [55][56]. OBI: **UNVERIFIED**.

---

## 5. Open-source repos (GitHub API, 2026-12-04)

**Furniture configurators / CAD**
- [Manwe-777/furniture-designer](https://github.com/Manwe-777/furniture-designer): 5★, MIT, last push 2026-10. TS + three.js. Every view comes from one flat list of panels (`buildDesign()→Part[]`). Checks shop rules before export; XLSX per material; drilling schedule. **Best architectural reference.**
- [pelletier197/Panelizer](https://github.com/pelletier197/Panelizer): 24★, MIT, 2026-11. TS web app; grain/kerf-aware layouts; DXF; design shared by link.
- [dprojects/Woodworking](https://github.com/dprojects/Woodworking) (FreeCAD): 605★, MIT, 2026-10. Cut list to csv/json/html/md; drilling tools.
- [lairdubois/OpenCutList](https://github.com/lairdubois/lairdubois-opencutlist-sketchup-extension): 636★, GPL-3.0, 2026-12. Use its export schema and label/diagram UX as reference (GPL, so no code reuse in closed software).
- [CreativeDesigner3D/home_builder_5](https://github.com/CreativeDesigner3D/home_builder_5) (Blender): 131★, GPL-3.0, 2026-12. Cabinet/closet library structure.
- [chemrich/cabineteer](https://github.com/chemrich/cabineteer): 9★, Apache-2.0. Python parametric cabinets + MCP server.
- [xiamingyang70/opencabinet](https://github.com/xiamingyang70/opencabinet): 0★, MIT. Wardrobe generator with interference checks.
- **No license, study only (0★)**: [andreysalenin/master-robe-builder](https://github.com/andreysalenin/master-robe-builder) (sliding-door overlap/track model, elevation, clearance checks, cut list, hardware list), [Jonasi-Deetens/wardrobe-studio](https://github.com/Jonasi-Deetens/wardrobe-studio), [GumyGam/closet-studio](https://github.com/GumyGam/closet-studio) (R3F).

**Cutting / nesting optimizers**
- [Nagatani/wood-cutting-optimizer](https://github.com/Nagatani/wood-cutting-optimizer): MIT. TS, Python and Rust/WASM versions with the same JSON API; guillotine cuts, kerf, grain lock, reusable offcuts.
- [rmzlb/gomory](https://github.com/rmzlb/gomory): 4★, MIT, TS. Two-stage guillotine; PDF/SVG output.
- [tyschroed/guillotine-packer](https://github.com/tyschroed/guillotine-packer): 36★, MIT, TS (last push 2024).
- [kacperwyczawski/autocut](https://github.com/kacperwyczawski/autocut): AGPL-3.0, browser-based.
- [soimy/maxrects-packer](https://github.com/soimy/maxrects-packer): 252★, MIT. Not guillotine, so layouts need checking for panel-saw cuttability.
- [JeroenGar/gdrr-2bp](https://github.com/JeroenGar/gdrr-2bp): 49★, MIT, Rust.
- [jagua-rs](https://github.com/JeroenGar/jagua-rs): 233★, MPL-2.0, for irregular CNC nesting.
- [SVGnest](https://github.com/Jack000/SVGnest): 2.6k★, MIT. Deepnest has no license, so avoid it.

**Drawings and geometry**
- [microsoft/maker.js](https://github.com/microsoft/maker.js): 2.0k★, Apache-2.0. Panel and drilling drawings to DXF/SVG/PDF.
- [three-bvh-csg](https://github.com/gkjohnson/three-bvh-csg): 969★, MIT. Show holes and grooves in 3D.

**Research on automatic assembly instructions**
- Agrawala et al. 2003: separates a *planner* (assembly order) from a *presenter* (step diagrams) [61].
- Automatic exploded views (Li et al. 2008) [62].
- IKEA-Manual dataset: 102 objects with parts and step plans [63].
- Automated furniture pipeline producing BOM and assembly instructions (MDPI 2024) [64].
- Web tool for step animations with LLM-assisted part grouping (MDPI 2025) [65].
- How Tylko actually generates its manuals is not public (**UNVERIFIED**).

---

## 6. Could not verify

- "Formify" (no such company found).
- Tylko FAQ pages and ESG report (blocked; snippets only).
- Mycs details.
- schrankwerk.de site (blocked); deinSchrank configurator limits.
- PRO100's full CSV column layout.
- Rejs and Nomet: found only as hardware makers, no cutting service.
- Häfele/Hettich/Egger distributor ordering portals.
- OBI cutting; official Castorama/Leroy Merlin cutting rates.
- Kerf and minimum part size for most shops.
- Cabinet Vision S2M; KD Max and Cabinet Planner deliverables.
- The e-Rozkroje vendor; WaCaDe's vendor.

---

## Sources

1. https://tylko.com/Tylko_ESG_report_digital_EN_19.pdf (s)
2. https://tylko.com/faq/tags/assembly/how-do-i-assemble-my-tylko-shelf (s)
3. https://www.thedesignsheppard.com/furniture/tylko-custom-built-storage-to-fit-your-space
4. https://www.designboom.com/design/tylko-applies-augmented-virtual-reality-customizable-furniture-03-20-2024/
5. https://tylko.com/en-ot/faq/articles/customisation/customise-storage-configurator ; https://tylko.com/faq/tags/configurator/what-does-density-mean (s)
6. https://www.ikea.com/nl/en/customer-service/knowledge/articles/224bd15c-c084-4535-g611-f45d396066e4.html ; https://www.ikea.com/us/en/rooms/bedroom/how-to/how-to-design-your-perfect-pax-wardrobe-pub8b76dda0 (s)
7. https://www.ikea.com/se/en/customer-service/knowledge/articles/8fc7f425-42cc-46e4-geef-g0eg5g334f73.html (s) ; https://www.ikea.com/ch/en/planners/besta-planner
8. https://www.ikea.com/sa/en/p/platsa-frame-white-30330947/ (s)
9. https://fr.mycs.com/storages/wardrobes-tall (s)
10. https://www.pickawood.com/eu/advice-service/product-details/wardrobes ; https://www.pickawood.com/eu/configurator/wardrobe (s)
11. https://www.deinschrank.de/ ; https://www.trustedshops.de/bewertung/info_X51AA871C100C2B85F67F085AFAB9348F.html (s)
12. https://prospekte.schrankwerk.de/aufmassanleitungen/Aufmassanleitung_Schrank_Schraege_rechts.pdf (s) ; https://www.trustedshops.de/bewertung/schrankplaner-de (s)
13. https://www.meine-moebelmanufaktur.de/ ; https://www.meine-moebelmanufaktur.de/wp-content/uploads/Aufmassanleitung-U-Nische-neu.pdf (s)
14. https://www.dessinetonmeuble.fr/11-how-it-works
15. https://apps.apple.com/pl/app/designer-komandor/id1509984975 (s)
16. https://hurtownia.komandor.pl/podkarpackie/wp-content/uploads/2018/05/Kallisto-instrukcja.pdf
17. https://superszafy.pl/konfigurator-szaf-na-wymiar/
18. https://meble-bis.com.pl/ ; https://meble-bis.com.pl/konfigurator ; https://meble-bis.com.pl/gdzie-zlecic-rozkroj
18a. https://www.goryniak.pl/konfigurator-szaf-przesuwnych.html
19. https://tektonis.co/blog/kreatory-mebli-online-ktory-wybrac
20. https://foxma.pl/projektowanie-szaf/
21. https://www.castorama.pl/projektowanie-mebli-atomia
22. https://www.raumplus.com/blog/wardrobe-configurator
25. https://www2.cadprojekt.com.pl/zasoby/pdf/opisy-techniczne/ulotka-Modul-Szaf-Wnekowych.pdf
26. https://www.ecru.pl/en/jump-to ; https://www.ecru.pl/en/nowy-rozkroj ; https://www.blum.com/pl/pl/services/industrial-production/cad-cam-interface/software-partners/pro100/
27. http://download.pro100.eu/pl/pro100_manual_pl.pdf (s) ; http://technikistolarskie.pl/forum/viewtopic.php?f=55&t=2803&start=150 (s)
28. https://wooddesigner.org/polyboard-software-tools/ ; https://wooddesigner.org/help-centre/polyboard-cut-list-plans-cost-report/
29. https://wooddesigner.org/help-centre/opticut-create-cutting-list/
30. https://www.optimik.com/Files/Help/ImportExportPrint.pdf
31. https://dev.to/akshay_nikhare/parametric-furniture-design-with-imos-ix-22cf
32. https://en.wikibooks.org/wiki/Cabinet_Vision:_The_Last_Mile ; https://hexagon.com/products/cabinet-vision-xreporting (s)
33. https://www.mozaiksoftware.com/mozaik-manufacturing-subscription
34. https://scopicsoftware.com/portfolio/desktop/sketchlist-3d/ (s)
35. https://graitec.com/uk/products/woodwork-for-inventor/ ; https://www.symetri.co.uk/products/woodwork-for-inventor/features/ (s)
36. https://www.archiexpo.com/prod/yuan-fang/product-60527-161968.html ; https://slashdot.org/software/p/Cabinet-Planner/ (s)
37. https://github.com/lairdubois/lairdubois-opencutlist-sketchup-extension ; https://raw.githubusercontent.com/lairdubois/lairdubois-opencutlist-sketchup-extension/master/src/ladb_opencutlist/ruby/worker/cutlist/cutlist_export_worker.rb
38. https://www.cutlistoptimizer.com/
39. https://knowledge.maxcutsoftware.com/doc/how-to-specify-input-item-type-eg-panel-hardware-etc-csv-import (s)
40. https://www.blum.com/eu/en/services/planning-construction-product-selection/cabinet-configurator/
41. https://www.meble.pl/ciecie-plyt ; https://www.meble.pl/rozkroj,plyty-meblowe ; https://www.meble.pl/gfx/meblepl_przykladowy_rozkroj.csv
42. http://wiki.ncsit.pl/er-skladanie-zamowienia/ ; https://wiki.ncsit.pl/import-zamowien-z-plikow-xls-csv/
43. https://www.forplyt.pl/do-pobrania/3-zamawianie-plyt-cietych.html (XLSX v1.9.2)
44. https://walkerhurtownia.pl/wp-content/uploads/2024/01/Zamowienie-na-formatki-Walker-Hurtownia.xlsx
45. https://www.korner.pl/wp-content/uploads/2020/02/Formularz-Ci%C4%99cia-i-Oklejania-Cz%C4%99stochowa.pdf
46. https://remontex.com.pl/rozkroj-on-line/
47. https://www.meblewymiarowe.pl/poradniki/formatki-ciecie-i-oklejanie-plyt
48. https://woodconnect.eu/blog/plyta-meblowa-na-wymiar-jak-zamowic-dociete-formatki-krok-po-kroku
49. https://www.formatowanie.net/
50. https://b-krang.com.pl/zlecenie-na-rozkroj-i-okleinowanie-plyty/
51. https://www.komandorhurtownia.pl/uslugi/obrobka-plyt/
52. https://erozrys.dlh.pl/en/content/show_cms_page/4
53. https://mebrandt.pl/cennik
55. https://magiaplytek.pl/ile-kosztuje-ciecie-plyt-w-castoramie-aktualne-ceny/
56. https://www.leroymerlin.pl/produkty/plyta-meblowa-laminowana-biala-u511-18-mm-280x207-cm-swiss-krono-41349882.html
57. https://merkurysieradz.pl/uslugi-ciecia/
58. https://plyciarz.pl/uslugi/
59. https://ucpcdn.thyssenkrupp.com/_binary/UCPtkBAMXPoland/614c17dd-e5c3-40bc-b680-eb5f3dcf7dff/Uslugi-serwisowe-tworzywa-sztuczne-katalog.pdf (s)
60. https://wiprumia.pl/aktualnosci/rozkroj-plyt-online-zamow-formatki-meblowe-przez-internet/
61. https://graphics.stanford.edu/papers/assembly_instructions
62. https://grail.cs.washington.edu/projects/exview3D
63. https://cs.stanford.edu/~rcwang/projects/ikea_manual
64. https://www.mdpi.com/2079-9292/13/13/2483
65. https://www.mdpi.com/2073-431X/14/12/521

`[gh]` = the GitHub repository linked in §5.

