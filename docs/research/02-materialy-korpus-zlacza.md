# Research 02 — materiały, korpus, złącza, wiercenia, półki, montaż

> Płyty, obrzeża, rozkrój, konstrukcja korpusu, złącza (System 32, konfirmat, Minifix, kołki), ugięcie półek, ergonomia, kolejność montażu, słownik PL–EN.
>
> Raport źródłowy w języku angielskim, przygotowany podczas researchu 2026-12-04 (agent badawczy, WebSearch/WebFetch).
> Polskie streszczenie i decyzje: `docs/plan-wdrozenia.md` (załączniki A–C) oraz `docs/adr/`.
> Wartości oznaczone [!], [?] lub UNVERIFIED wymagają weryfikacji przed użyciem w produkcji (flaga `verified: false` w katalogu).

---

# Carcass furniture engine: technical reference for the PL/EU market (as of 2026-12-04)

**How to read this.**
- **[M]** means manufacturer-specific. **[G]** means general trade practice. **[D]** means I derived or calculated it. **[!]** means a weak source (a forum post or a search snippet), conflicting sources, or no source at all.
- Each key in brackets, such as [PFL], links to a source; the full list of URLs is at the end.
- Hinges, drawers, wardrobe rails and sliding doors are left out, as agreed.
- **What I could not get:** the paid texts of EN 14749 and EN 16122 (I only had previews plus the CATAS summary), and the 32-page Hettich connector PDF, which would not open.

## 1. Board materials (*płyty*)

| Item | Value | Source |
|---|---|---|
| Thicknesses of melamine-faced chipboard, LDSP (*płyta wiórowa laminowana*, also called MFP) | Pfleiderer 8–38 mm (8/10/12/13/15/16/18/19/22/25/28/30/32/38) [M]; Swiss Krono 10–38 mm [M]; Kronospan 8–28 mm [M] | [PFL] [SKP2] [KRO] |
| Typical use | 18 mm for carcasses and shelves is the most common; 16, 22 and 28 mm are also used | [KB1] [MUR1] |
| Sheet formats | 2800×2070 is standard at Egger, Swiss Krono and Kronospan [M]. Some Kronospan decors come in 5600×2070 [M]. Kronospan 2440×2070 and 5250×2070 [!]. An older format is 2500×1830 | [EGGnbs] [SKP2] [KRO] [MUR1] |
| Thickness tolerance | ±0.3 mm up to 20 mm (surface classes 1–2); +0.5/−0.3 mm for classes 3A–4 and gloss; ±0.5 mm above 20 mm | [EGG] [PFL] |
| Length/width, squareness | ±5 mm on full sheets, ±2.5 mm on cut parts; squareness 2 mm/m; edge straightness 1.5 mm/m | [EGG] [SKP2] |
| Flatness, edge damage | Flatness ≤2 mm/m; edge damage ≤10 mm on sheets, ≤3 mm on cut parts | [EGG] [PFL] |
| Real thickness | Egger "19 mm": Eurodekor 19.0, Feelwood 19.6, Plus 20.2 [M]. "An 18 mm board is often 18.3 mm" [!] | [EGG] [CEN1] |
| Chipboard density (P2 grade) | 16 mm: 660 kg/m³; 18–19 mm: 650 kg/m³ (±5%) | [SKP2] |
| Bending strength / stiffness (these equal the EN 312 P2 minimums) | 13–20 mm: 11 / 1600 N/mm²; 20–25 mm: 10.5 / 1500 N/mm² | [PFL] [SKP2] |
| Weight per area | 16 mm: 10.4 kg/m²; 18 mm: 11.7 kg/m² (67.8 kg per sheet); 25 mm: 16.3 kg/m² | [CDO] |
| MDF, >12–19 mm (EN 622-5) | Bending strength 20, stiffness 2200, internal bond 0.55 N/mm². Density 750 or 800 kg/m³: two tables in the same data sheet disagree [!] | [SKMDF] |
| HDF back panel (*plecówka*) | 3 mm, 2800×2070, white lacquered [M]; 2850×2070 [M]; nobilia uses 2.8 mm [M]. Density >900 kg/m³ [!], so about 2.7 kg/m² [D] | [HDF1] [BOM] [NOB] [KB2] |
| Birch plywood (*sklejka*) | 680 kg/m³ [M]. 18 mm stiffness 7863 N/mm² along the face grain, 6688 across (EN 310, from a third-party data sheet). Formats 2500×1250 and 2440×1220 | [MET] [NIL] [CDO] |
| Formaldehyde | E1 = 0.124 mg/m³ (0.1 ppm, EN 717-1). EU REACH limit, Regulation (EU) 2023/1464: ≤0.062 mg/m³ for furniture and wood-based articles from 6 Aug 2026 (vehicles from 2027). German "E05" is about half of E1 [!] | [WKI] [SKP2] |

**Grain direction (*usłojenie*).**
- Polish cut lists give the length along the grain first: "długość zawsze podajemy zgodnie z kierunkiem słojów" [WCN].
- On wood decors the grain runs along the long side of standing parts, so it is vertical on doors [RKK].
- Drawer fronts in one stack share one grain direction [RKK].
- Plain (uni) decors may be rotated freely in the cutting layout [RKK].

## 2. Edge banding (*obrzeże*)

| Rule | Value | Source |
|---|---|---|
| Thickness by use | 0.4 mm on backs and shelves; 1 mm on carcass and fronts; 2 mm on tables and knock-prone edges; at least 1 mm on coarse boards | [OST1] |
| Polish trade practice | 0.4–1 mm on hidden edges, 2 mm on fronts. Fronts are banded on all 4 edges. Sides, tops and shelves are banded on the front edge only. Plywood backs get no banding | [RKK] |
| nobilia [M] | Carcass front edges: PP band. Top, bottom and back edges: paper edge. Loose shelves: PP on the front. Fronts: 1.5 mm PP | [NOB] |
| Widths for 16–19 mm board | 22×0.4, 22×0.8, 22×2, 23×0.8/2.0 | [REH] [HRX] [CAS2] |
| ABS band tolerances | Width ±0.5 mm. Thickness ±0.15 mm (bands ≤1 mm), +0.10/−0.20 mm (1.1–2 mm). Bow along the length ≤3 mm/m | [OST2] |
| Minimum radius (band pre-heated) | 15 mm for a 1 mm band; 25 mm for a 2 mm band | [OST2] |
| Smallest part an edgebander takes | 70 mm wide × 210 mm long, 10–45 mm thick [M] | [HOE] |

**Cut size vs finished size (*wymiar netto/brutto*, before/after banding).**
- There is no market-wide convention:
  - One shop tells you to subtract the band thickness yourself [SHD].
  - Another wants sizes including the band [TMX].
  - A third says to ask the workshop [RKK].
- **Engine rule:** store the finished size. Output cut size = finished size minus the band thickness on both opposite edges, and label the list header explicitly with the convention used.
- Many shops ignore bands of 0.5 mm or less when cutting [!].
- **Band ordering allowance:** edge length plus 30–50 mm per edge, plus about 5% of the roll [!].

## 3. Cutting (*rozkrój*)

| Item | Value | Source |
|---|---|---|
| Saw kerf (*rzaz*) | 2.8–4.4 mm on HOMAG/Schelling saws [M]; cutting optimisers default to 4 mm | [TKM] [OPT] |
| Sheet edge trim (*formatyzacja*) | Each sheet edge is trimmed to remove damage. Edges may be chipped up to 10 mm, so trim at least 10 mm per edge [D] | [MXC] [EGG] |
| Minimum part | 50×50 mm on the saw [M]; one shop says there is no fixed minimum | [TKM] [WCN] |
| Accuracy | Panel saw ±1 mm | [RKK] |
| Waste / price | About 20% waste; about 1.30 zł per running metre cut | [CEN2] [KB3] |

Panel saws make only straight cuts that run right through the sheet (guillotine cuts), so the layout must allow that. Parts whose grain direction is fixed cannot be rotated in the layout [G].

## 4. Carcass (*korpus*)

**Basic geometry [D]** (t = real board thickness):
- Top and bottom placed between the sides: L = W − 2t.
- Sides run the full height H when there is a plinth, or H minus leg height when on legs.
- Plinth board between the sides: W − 2t.
- If the top sits on the sides instead (*wieniec nakładany*), each side is H − t.

**Back panel options:**

| Option | Data | Back size [D] | Source |
|---|---|---|---|
| In a groove (*wpust*) | nobilia: grooves 4–6 mm deep in the sides; back screwed to top and bottom [M]. Forums: 3.2 mm groove width for 3 mm HDF; depth = back thickness + 1 mm, or 5.5 mm; groove 5–19 mm from the rear edge [!] | inner size + 2(d − 1), where d = groove depth | [NOB] [WWK] [WD1] [WW1] |
| In a rebate (*felc*) | Rebated back fixed with 4×12 pan-head screws; a flat back laid on the rear edges is fixed with clips [M][!] | – | [HET796] |
| Nailed on the rear edges | Square the diagonals first, then nail at even spacing. The back is the main bracing element; too few nails and it pulls away [!]. No spacing standard found | outer size − 2×2 mm [!] | [CEN3] [CEN4] |
| Split back | nobilia splits the back of wall units over 1000 mm wide that have no middle post [M]. An 8 mm H-profile joins the pieces [M]. One HDF sheet covers at most about 2050×2780 [D] | – | [NOB] [OSTH] |

**Plinth, partitions, wall units:**
- **Plinth (*cokół*):** nobilia uses 70/100/150/200 mm in 13 mm MDF [M] [NOB]. Hettich makes a 100 mm levelling foot with a 95–123 mm range [M][!] [HETF], and GTV a 40×40 mm leg, 100 mm plus adjustment [GTVL]. I found no source for how far the plinth should sit back [!].
- **Partitions (*przegrody*):** usually on a 40/50/60/80 cm grid [MUR1]. GTV's Overline sliding-door system allows at most 800 mm between partitions, or 650 mm for doors over 35 kg [GTV1].
- **Wall units (for later kitchens):** at least 2 hangers (*zawiesia*), at most 75 kg per unit and 16 kg per shelf [M] [NOB].

**Standards and stability:**
- **Current standard:** EN 14749:2016+A1:2022 (in Poland PN-EN 14749+A1:2022-10). Relevant clauses:
  - 5.3.2 shelves
  - 5.3.3 shelf supports
  - 5.4 stability (amendment A1 added 5.4.3 for TV furniture)
  - 5.5 floor-standing units meant to be fixed to the building
  - Annex D: force calculation
- **Test methods** are in EN 16122:2012. The wall and the wall fixings are outside the standard's scope [STN] [ITEH].
- **EN 16122 test loads**, as summarised by CATAS [CAT1]:
  - shelf deflection at 1.0 or 1.5 kg/dm², limit 0.5% of span
  - shelf supports 0.65 kg/dm² plus a 1.7 kg impact
  - top surface 750 N (non-kitchen)
  - clothes-rail supports 4 kg per dm
  - units fixed to wall and floor 200 N
  - drop test 50 mm
- I did not find the unit height above which wall fixing is mandatory [!].
- **Tip-over check [D]:** F_tip ≈ m·g·(D/2)/H. A 92 kg wardrobe, 1000×2360×580 mm, tips over at about 110 N pulled at the top. So always fix to the wall. IKEA states PAX "must be fixed to the wall", with fixings sold separately [IKEA1] [IKEA3]. A Polish assembly guide says tall units "MUSZĄ być przymocowane" (must be fixed) [CEN3].

**Stand-up clearance** (room needed to tip an assembled carcass upright):
- Rule: ceiling ≥ √(H²+D²) + 25 mm [D]. I checked it against IKEA's PAX minimum ceiling heights [IKEA1]:

  | H×D (cm) | √(H²+D²) (cm) | IKEA minimum ceiling (cm) | Margin (cm) |
  |---|---|---|---|
  | 201×35 | 204.0 | 206 | 2.0 |
  | 201×58 | 209.2 | 211 | 1.8 |
  | 236×35 | 238.6 | 241 | 2.4 |
  | 236×58 | 243.0 | 245 | 2.0 |

- If the carcass is built upright instead, the ceiling must be H + 1 cm with hinged doors or H + 4 cm with sliding doors [IKEA1].

**Size limits for one carcass:**
- IKEA PAX frames are 50/75/100 cm wide, 201/236 cm high and 35/58 cm deep [M] [IKEA2].
- nobilia tall units are 2016–2232 mm high, in 72 mm steps [M] [NOB].
- The 2800 mm sheet length caps a side at about 2780 mm [D].

**Built-in wardrobes:**
- Measure the niche at floor and ceiling and design to the smaller value. If the difference exceeds 1.5 cm, build a full enclosure [MUR1].
- Make panels 1–2 mm shorter than the ceiling height, and fix them with angle brackets and wall plugs [KB4].

## 5. Connectors and drilling (*złącza, wiercenia*)

**System 32 hole grid:**
- Ø5 mm holes, 12–14 mm deep, on a 32 mm pitch.
- Rows sit 37 mm from the front edge and 37 mm from the rear edge or back-panel face [W32].
- **Partitions with shelves on both faces:** drill through-holes and use double-ended pins (Hettich Duplo, Ø5 both ends, rated L 50) [M] [HETD], or offset the two sides by 16 mm [!].

**Minifix 15 cam connector (Häfele) [M] [H713]:**

| Board (mm) | Ø15 housing depth (mm) | A = edge-hole axis from face (mm) |
|---|---|---|
| 16 | 12.5 (+0.5) | 8.0 |
| 18 | 13.5 (+0.5) | 9.0 |
| 19 | 14.0 (+0.5) | 9.5 |

- **Housing and edge hole:** B, the distance from the housing centre to the panel end, is 24 or 34 mm. The edge hole is Ø7 or Ø8 depending on the bolt.
- **Bolts** [H717] [H718]:
  - M100 (8.5 mm thread) and M200 (11 mm thread) screw into a Ø5 hole.
  - An M6 version screws into sleeves set in Ø8/Ø10 holes.
  - C100 is pressed into a Ø8 hole, for boards 15 mm or thicker.
- **Cover caps:** Ø17 plastic, Ø18 wood [H716].
- **GTV equivalents:** WK-CAM-15-12-D for 16 mm board, WK-CAM-15-13-D for 18 mm [GTVC].
- **Maxifix** (Ø35 housing) is for boards 18 mm and up [H726].

**Confirmat screw (*konfirmat*) 7×50:**
- **Hardware:**
  - Ø5 pilot, drilled with a Ø5/7 stepped bit [HETS]; head Ø10 [DKH]; Würth sells a 5×7×10 stepped bit [WUR].
  - Lengths 40/50/70 mm; shank diameters 5/6.3/7 mm [WCS].
- **Holes [D]:** in the face panel, Ø7 straight through plus a Ø10 countersink. In the edge, a Ø5 pilot about 35 mm deep, centred at t/2.
- **Spacing:**
  - Keep at least 37 mm from the ends.
  - Typical counts: 2–3 screws for a 300 mm joint, 3 for 380–510 mm, 4 for 600 mm.
  - Another source says "no more than 128 mm apart", which conflicts with those counts [!] [WW2] [WW3].
- **In MDF:** use a 5.2 mm pilot. Over-driving strips the hole [WW2].

**Dowels (*kołki*):**
- nobilia uses 8×30 [M] [NOB]; 8×35 is the other common size.
- About ⅓ of the dowel length goes into the face panel and ⅔ into the edge. Add 1 mm per hole for glue.
- Face holes at least 12 mm deep for 35 mm dowels, leaving at least 3 mm of board below.
- Use straight-flute dowels in chipboard.
- For glued (non-knock-down) joints: about 4 dowels per joint at 300 mm, 6 at 600 mm [WW4] [WW5].

**Shelf supports (*podpórki/wsporniki półek*):**
- Ø5 is standard; Ø3 variants exist [HETDIY][!].
- EN 16337 rates capacity in kg per support [EN16337]:
  - Häfele 282.24.710: 12.5 kg each [HAF282]
  - Häfele H3138, with a lock against lifting: 9.4 kg each [HWT]
- Hettich rates by load group (kg/m²):
  - glass support with tilt prevention (4–6 mm glass): L 25 [OSTG]
  - Duplo: L 50 [HETD]
  - glass support 47609: L 75 [HETG]
- **Required capacity per pin [D]** = shelf area × load / 4. Example: an 800×500 mm shelf at 1.0 kg/dm² needs 10 kg per pin.

**Hidden connector for fixed shelves:** Rafix 20, a Ø20 bore in the shelf face on the 37 mm line, engaging a Ø5 System 32 hole [M] [HUS].

**Drill bits (Häfele part numbers):** Ø5 001.20.505; Forstner Ø15 001.24.443; Ø8 brad point 001.20.508 [HUS].

## 6. Shelf deflection (*ugięcie*)

**Pass criteria:**
- EN 16122: deflection ≤0.5% of span at 1.0 or 1.5 kg/dm². Example: 3.8 mm on a 760 mm span, measured from horizontal [CAT1] [CAT2].
- Sagulator (an online shelf-sag calculator): ≤0.02 in/ft, about L/600. That is 3× stricter than EN, which means spans about 0.69× as long. It adds 50% for creep [SAG].
- For wood panels the usual convention is to double the deflection for creep [PUR].

**Formula [D]** (simply supported shelf, uniform load p over its area, in N/mm²; 1 kg/dm² = 9.81·10⁻⁴ N/mm²):
- Deflection: δ = 5pL⁴ / (32Et³).
- Maximum span: L_max = (32αEt³ / (5pk))^⅓, where α is the allowed deflection as a fraction of span and k is the creep factor.
- With α = 0.005 this becomes L_max = (0.032·E·t³ / (p·k))^⅓.
- The result does not depend on shelf depth.
- k = 1.0 for short-term, 1.5 per Sagulator, 2 per Purdue.
- Adding the shelf's own weight ρgt (about 0.12 kg/dm² for 18 mm chipboard) cuts L_max by 4–7%.

**Maximum span L_max (mm)**, α = 0.5%, k = 1, applied load only:

| Shelf | E (N/mm²) | 0.5 kg/dm² | 1.0 kg/dm² | 1.5 kg/dm² |
|---|---|---|---|---|
| 16 mm chipboard | 1600 | 753 | 598 | 522 |
| 18 mm chipboard | 1600 | 847 | 673 | 588 |
| 25 mm chipboard | 1500 | 1152 | 914 | 799 |
| 18 mm MDF | 2200 | 942 | 748 | 653 |
| 18 mm birch plywood, grain along span | 7863 | 1441 | 1144 | 999 |

- Multiply by 0.874 for k = 1.5, or by 0.794 for k = 2.
- The chipboard and MDF E values are code minimums, so these spans are conservative [!].
- 0.5 kg/dm² equals nobilia's shelf rating of 50 kg/m² [NOB].

**Making shelves stiffer:**
- Shorten the span with a partition.
- Go to 25 mm.
- Add a front edge strip or double the shelf [FWW] [SAG].
- Fixing both ends cuts deflection up to 5× in theory, but real joints are only partly rigid, so do not count on it [D].

## 7. Wardrobe ergonomics

| Item | Value | Source |
|---|---|---|
| Interior depth for hanging | At least 58 cm, 60 cm standard; a niche of 70 cm is ideal | [MUR2] [MUR1] [HOU] [KB4] |
| Depth for folded items | 35–40 cm | [MUR2] |
| Rail height | Long garments 150–170 cm; jackets 120 cm; shirts and trousers 100 cm | [MUR2] [OFT] |
| Clear hanging height | Short garments 100–110 cm; long at least 150 cm; double hanging needs at least 210 cm in total | [CASW] [HOU] |
| Rail to shelf above | At least 6 cm [!] | [MUR2] |
| Shelf spacing | 25–38 cm (30–35 cm at eye level); daily-use shelves at least 90 cm above the floor [!] | [MUR2] [KB5] |
| Drawers | 8–12 cm internal height; belts about 6 cm | [MUR2] |
| Upper zone | Rarely used items, or a pull-down rail (pantograph). Reach data is in PN-EN 547-3 | [CASW] [CIOP] |

## 8. Assembly practice (*montaż*)

**Standard order:**
1. Check all parts against the list. Clear 1–1.5 m around the work area and protect the floor [CEN3].
2. With the panels lying flat, fit dowels, cam bolts, hinge plates, drawer runners and rail sockets [G].
3. Join the bottom, top and fixed shelves to one side, then add the other side. Point each cam's arrow toward its bolt and tighten until you feel firm resistance [CEN3].
4. Lay the carcass face down and make the diagonals equal. Then fit the back: slide it into the grooves before closing the carcass, or nail it at even spacing [CEN3] [CEN4].
5. Fit the plinth or legs, stand the carcass up (2 people) [IKEA1], and level it.
6. Join neighbouring carcasses and fix to the wall [CEN3] [IKEA1].
7. Fit shelves, rails and interior parts, then doors and drawers. Adjust hinges (2–3 adjustment screws), with the final turns by hand [CEN3].
8. Fit cover caps [H716].

**Common mistakes:**
- Causes of assembly errors [CEN3]:
  - misreading or wrong order 45%
  - drill misuse 25%
  - reversed panels 15%
  - parts not checked 10%
- Use a low clutch setting [CEN3]. Over-driven confirmats strip their holes [WW2].
- DIY time: a chest of drawers takes 2–3 hours, a corner wardrobe 6–8 hours [CEN3].

**IKEA instruction structure:**
- Wordless illustrations only [IKEA4].
- The designers build the product first, aim for clarity and continuity, and show large parts before small ones [FC].
- One discrete action per step, and an inventory page with part counts [VIG].
- A 6-digit part number next to each hardware drawing [IKEAKR][!].
- A two-person icon, plus the wall-fixing warning [IKEA1].

**Legal note [!]:** the EU product safety regulation (GPSR, (EU) 2023/988) requires instructions and safety information in Polish for sales in Poland. I have not re-checked this in this session.

## 9. Glossary (PL → EN)

| Polish | English |
|---|---|
| bok; przegroda | side panel; partition |
| wieniec górny / dolny (nakładany / wpuszczany) | top / bottom panel (sitting on the sides / between the sides) |
| półka stała / ruchoma (przestawna) | fixed / adjustable shelf |
| plecy, plecówka; wpust (rowek); felc (wręg) | back panel; groove; rebate |
| cokół; nóżka regulowana; klips cokołu | plinth; levelling leg; plinth clip |
| listwa; trawers | strip or rail; stretcher |
| blenda, maskownica | filler / scribe panel; cover strip |
| konfirmat | confirmat screw |
| złącze mimośrodowe (mimośród); trzpień | cam connector; cam bolt |
| kołek (meblowy); kołek rozporowy | dowel; wall plug |
| podpórka / wspornik półki | shelf support (pin) |
| obrzeże; okleiniarka; frez wstępny | edge band; edgebander; pre-milling |
| formatka; rozkrój; formatyzacja; rzaz | cut part; cutting layout; sheet edge trimming; saw kerf |
| piła formatowa / panelowa | sliding-table saw / panel (beam) saw |
| usłojenie, kierunek struktury | grain direction |
| zawiesie; kątownik | cabinet hanger; angle bracket |
| wymiar netto / brutto (przed / po oklejeniu) | cut size / finished size (before / after banding) |
| ugięcie; nośność; pełzanie | deflection; load capacity; creep |
| nadstawka; przekątna | top box; diagonal |
| płyta wiórowa laminowana; płyta pilśniowa; sklejka | melamine-faced chipboard (LDSP); fibreboard (HDF/MDF); plywood |

## 10. Recommended defaults for the configurator engine

| Parameter | Default | Why |
|---|---|---|
| Carcass and shelf board | 18 mm chipboard, P2 grade, compliant with REACH 2023/1464. Real thickness set per decor (18.0; structured decors +0.6) | Most common thickness [KB1]; the formaldehyde limit is law since 6 Aug 2026 [WKI]; tolerances and structured surfaces [EGG] |
| Sheet and grain | 2800×2070; grain along the 2800 side; first dimension = grain direction | [SKP2] [WCN] |
| Kerf and sheet trim | 4.4 mm kerf; 10 mm trim per sheet edge; overridable per cutting shop | Top of the measured kerf range [TKM]; edge chipping up to 10 mm [EGG] [!] |
| Size output | Output both finished and cut sizes (cut = finished minus bands), with the header labelled "po/przed oklejeniem" | No common convention exists [RKK] [TMX] [SHD] |
| Edge banding | 22×0.8 ABS on carcass and shelf front edges and on visible outer edges; 22×2 on doors; none on back or hidden edges | [OST1] [RKK] [NOB] |
| Back panel | 3 mm HDF in a 4×6 mm groove in sides, top and bottom, 10 mm from the rear edge; back = inner size + 10 mm in each direction | nobilia groove depth 4–6 mm [NOB]; groove width at least 3.2 mm [WWK]; the 10 mm setback is unsourced (forums give 5–19 mm) [!] |
| Budget back option | Nailed HDF, outer size − 4 mm in each direction; 1.2×16 nails every 100 mm, nailed after squaring | Procedure from [CEN3]; nail spacing has no source [!] |
| Back split | One piece up to 2050 mm wide; wider than that, use a partition or an H-profile | HDF sheet is 2070 wide [HDF1]; [OSTH] |
| Flat-pack joint | Minifix 15. For 18 mm board: Ø15 housing 13.5 deep, B = 34, edge hole Ø8 at 9.0 from the face, M200 bolt in a Ø5×12 hole. Add 8×35 dowels (face hole 12.5, edge hole 24). Use 2 cams + 2 dowels per joint up to 600 mm deep [!] | Häfele data [H713] [H717]; B = 34 leaves 26.5 mm of board beyond the housing, vs 16.5 mm at B = 24 [D]; dowel rules [WW4] |
| Workshop / built-in joint | Confirmat 7×50: face hole Ø7 + Ø10 countersink; edge hole Ø5×35 at t/2. First screw 37 mm from front and back, then at most 224 mm apart | [HETS] [WUR]; matches the 2/3/4 screw counts in [WW2] |
| Drilling grid | All connectors and shelf pins at 37 + 32n mm from the front edge and from the back-panel face | One drilling logic for jigs and CNC [W32] |
| Shelf pins | Ø5 holes 12 mm deep (no deeper than t − 5). Drill ±3 holes around each shelf position. Metal pins with a lift lock, at least 10 kg each. On partitions, through-holes with Duplo pins. Glass shelves get tilt-prevention supports | [W32] [HWT] [HAF282] [HETD] [OSTG] |
| Shelf span check | Warn when the span exceeds L_max (clothes 0.5 kg/dm², books 1.0 kg/dm², creep factor 1.5, E = 1600). For 18 mm that is about 740 mm (clothes) and 590 mm (books). Block spans over 900 mm and suggest 25 mm board or a partition | [D], using [PFL] [NOB] [CAT1] [SAG] |
| Partition spacing | At most 800 mm | [GTV1] [MUR1]; consistent with the span check |
| Plinth | 100 mm. Free-standing: chipboard plinth between the sides. Uneven floors: 100 mm levelling legs plus a clip-on plinth | [NOB] [HETF] |
| Carcass size limits | Width up to 1000 mm; height up to 2780 mm; depth 600 (hanging) or 350 (folded) | [IKEA2] [MUR2]; sheet length [D] |
| Stand-up check | Require ceiling ≥ √(H²+D²) + 25 mm. Otherwise instruct an upright build (H + 10 mm, or + 40 mm with sliding doors). Failing that, split into carcass + top box | [IKEA1] [D] |
| Wall fixing | Every wardrobe and tall unit: 2 angle brackets at the top, plus plugs chosen for the wall type (not supplied). Polish warning text | [IKEA1] [CEN3]; tip force about 110 N [D] |
| Built-in fit | Use the smallest of several niche measurements. Assemble in place panel by panel, sides 2 mm below the ceiling. Add a 50 mm filler on each wall that is out of plumb | [MUR1] [KB4]; the 50 mm filler width has no source [!] |
| Shelf setback | Loose shelves 15 mm back from the carcass front, with 2 mm clearance to the back panel | No source; keeps shelves clear of doors and hinges [!] |
| Instruction output | Parts list (ID, finished and cut size, grain, banding); hardware list (quantity, code, actual-size drawing); tool list; one action per step. Show the 2-person icon for parts over 1.5 m or over 25 kg | [FC] [VIG] [IKEA1]; the 2-person thresholds have no source [!] |

## Sources

[PFL]: https://www.pfleiderer.com/file_pim/Dokumente/dane-techniczne-decoboard-p2-im0039484.pdf
[SKP2]: https://www.swisskrono.com/pl-en/products/interiors/particle-boards/technical-data/
[SKMDF]: https://www.swisskrono.com/pl-en/products/interiors/mdf-boards/technical-data/
[KRO]: https://kronospan.com/en_cz/decors/view/kronodesign/standard/K016
[EGG]: https://downloads.egger.com/static/uk/TD_EGGER_Eurodekor_update_en.pdf
[EGGnbs]: https://source.thenbs.com/product/egger-eurodekor-faced-chipboard/fXnfWXU2nRQLPvyH39vBs1/6zDMVGMr9YMoTVCB1j6Fji
[KB1]: https://kb.pl/porady/wybieramy-plyty-laminowane-rodzaje-ceny-zastosowanie-opinie-porady
[KB2]: https://kb.pl/materialy-budowlane/plyty-budowlane/przeglad-plyt-pilsniowych-rodzaje-ceny-opinie-zastosowanie/
[KB3]: https://kb.pl/meble/inne-meble/cennik-ciecia-plyt-meblowych-zobacz-ile-zaplacisz-za-usluge/
[KB4]: https://kb.pl/meble/szafy/jak-zrobic-szafe-wnekowa-samodzielnie/
[KB5]: https://kb.pl/meble/szafy/jak-zaprojektowac-garderobe/
[MUR1]: https://muratordom.pl/wnetrza/projekty-i-aranzacje/szafa-na-wymiar-projekt-szafy-aa-9ogb-LoTS-byfF.html
[MUR2]: https://muratordom.pl/wnetrza/projekty-i-aranzacje/jak-zorganizowac-garderobe-praktyczne-wskazowki-i-dokladne-wymiary-aa-RHLN-U1nz-Rz2p.html
[CEN1]: https://cenauslug.pl/kalkulatory/kalkulator-formatek-szuflad-meblowych-wylicz-wymiary-elementow-w-mm
[CEN2]: https://cenauslug.pl/kalkulatory/kalkulator-powierzchni-plyt-meblowych-oblicz-m2-materialu-na-szafki
[CEN3]: https://cenauslug.pl/poradniki/najczestsze-bledy-przy-samodzielnym-montazu-mebli-modulowych-i-jak-ich-uniknac
[CEN4]: https://cenauslug.pl/problem/odstajaca-tylna-plyta-w-szafie
[CDO]: https://centrumdrewnaioklein.pl/blog/wymiary-plyty-meblowej-standardowe-formaty-grubosci-i-waga/
[HDF1]: https://www.hornbach.ro/conf/placa-hdf-kronospan-2800x2070x3-mm-alb/7615423/
[BOM]: https://www.bomar.grajewo.com/?p=9946
[MET]: https://www.metsagroup.com/contentassets/42b1c1d79c43410c8762dcd1c6cc31e1/metsa_wood_birch_product_datasheet_en.pdf
[NIL]: https://cdn.shopify.com/s/files/1/0578/1861/1764/files/Birch_Plywood_Technical_Data_By_Nilam_Makmur.pdf
[WKI]: https://www.wki.fraunhofer.de/en/departments/qa/profile/news/certification-reach.html
[WCN]: https://woodconnect.eu/blog/plyta-meblowa-na-wymiar-jak-zamowic-dociete-formatki-krok-po-kroku
[RKK]: https://rozkrojkuchni.pl/poradnik/rozkroj-plyty-meblowej
[SHD]: https://sklejka-hdf.pl/blog/precyzyjne-ciecie-plyt-meblowych-jak-uzyskac-idealne-formatki-na-wymiar/
[TMX]: https://tomexmeblowy.pl/narzedzia-online/kalkulator-rozkroju-plyty/
[OST1]: https://www.ostermann.eu/en/advice/services/expert-advice/edgings/for-each-project-the-right-edging
[OST2]: https://web.ostermann.eu/mamdata/PDF_Daten/Technische_Merkblaetter/Kanten/ABS-Kanten/ABS_Kanten_TM-PL_08_2021_ipdf_dase.pdf
[OSTH]: https://www.ostermann.eu/en_IE/product/back-panel-h-profile-8-mm-with-t-bar
[OSTG]: https://www.ostermann.eu/en_GB/product/glass-shelf-support-hettich-with-tilt-prevention
[REH]: https://interior.rehau.com/downloads/1751942/prospekt-obrzeza-raukantex.pdf
[HRX]: https://www.hranipex.com/en/product/hd-275014-abs-edge-birch-ojcow-pore-1033
[CAS2]: https://www.castorama.pl/obrzeze-blatowe-fola-pcv-22-x-2-mm-bialy/3663602218234_CAPL.prd
[HOE]: https://wtp.hoechsmann.com/en/lexikon/pdf/fel_g330_pl_2012.pdf
[TKM]: https://ucpcdn.thyssenkrupp.com/_binary/UCPtkBAMXPoland/614c17dd-e5c3-40bc-b680-eb5f3dcf7dff/Uslugi-serwisowe-tworzywa-sztuczne-katalog.pdf
[OPT]: https://wooddesigner.org/opticuts-optimization-parameters/
[MXC]: https://knowledge.maxcutsoftware.com/help/sheet-trim-settings
[NOB]: https://www.nobilia.de/fileadmin/assets/downloads/nobilia-Technische-Produktbeschreibung-pl.pdf
[WWK]: https://www.woodworker.de/forum/threads/kastenm%C3%B6bel-nut-f%C3%BCr-r%C3%BCckwand.105826/post-636109
[WD1]: https://wooddesigner.org/forum/polyboard/back-panel-groove/
[WW1]: https://woodweb.com/knowledge_base/Recessed_or_flush_cabinet_backs.html
[HET796]: https://shop.heesundpeters.com/media/30/2d/ea/1737720540/bk_796.pdf
[HETF]: https://shop.hettich.com/mk_RU/Further-products/Plinth-adjustment-fittings/Height-adjustable-leg-Euro%2C-450-kg-each/Levelling-foot-Euro%2C-100-mm/p/71840
[GTVL]: https://gtv.com.pl/en/produkt/NM-SQ40ADJ-100
[GTV1]: https://www.gtv.com.pl/images/products_files/Karta_techniczna_2020_376-387_OVERLINE.pdf
[GTVC]: https://gtv.com.pl/en/produkt/WK-CAM-15-12-D
[STN]: https://normy.normoff.gov.sk/norma/135304/nahlad
[ITEH]: https://standards.iteh.ai/catalog/standards/cen/260b7521-1c79-49e5-a28f-d8c29ef3bb23/en-14749-2016-fpra1
[EN16337]: https://standards.iteh.ai/catalog/standards/cen/1b1ba3b3-87ab-4d92-9aee-3c677c5d744e/en-16337-2013
[CAT1]: https://catas.com/uploads/media/catas-tabellanormemobilieng.pdf?v3.1
[CAT2]: https://catas.com/uploads/media/mobili-e-ripiani-imbarcati-alcune-considerazioni-eng.pdf
[IKEA1]: https://www.ikea.com/ie/en/files/pdf/ce/60/ce603a6a/pax-wardrobe-ceiling-height-clearance-a5.pdf
[IKEA2]: https://www.ikea.com/ie/en/customer-service/knowledge/articles/5042fe04-6609-4fdf-96fb-bd2f5e0d385e.html
[IKEA3]: https://www.ikea.com/global/en/our-business/our-view-on/clothing-storage-unit-furniture-stability
[IKEA4]: https://www.ikea.com/in/en/customer-service/knowledge/articles/1b535900-1570-4df8-9a95-105268a76456.html
[IKEAKR]: https://www.ikea.com/kr/en/customer-service/product-support/assembly-guides
[FC]: https://www.fastcompany.com/3052604/how-ikea-designs-its-infamous-instruction-manuals
[VIG]: https://www.viget.com/articles/what-ux-designers-can-learn-from-ikea/
[W32]: https://en.wikipedia.org/wiki/32_mm_cabinetmaking_system
[H713]: https://files.hafele.co.uk/CatalogFiles/www/23T7-13.pdf
[H716]: https://files.hafele.co.uk/CatalogFiles/www/23T7-16.pdf
[H717]: https://files.hafele.co.uk/CatalogFiles/www/23T7-17.pdf
[H718]: https://files.hafele.co.uk/CatalogFiles/www/23T7-18.pdf
[H726]: https://files.hafele.co.uk/CatalogFiles/www/23T7-26.pdf
[HUS]: https://s3.amazonaws.com/s3-absupply-net/pdf/hafele/001-24-426-connectors-and-shelf-supports-connectors-s11-16-s11-17-s11-31-s12-93.pdf
[HETS]: https://shop.hettich.com/de_NL/Further-products/Assembly-machinery/Drills-and-bits-for-hand-and-pillar-drills/Wood-drill-bit-with-cylindrical-shaft/Stepped-drill%2C-5-mm/p/19446
[DKH]: https://www.dkhardware.com/hafele-26444180-confirmat-connector-self-countersinking-with-tapered-tip-pz-cross-slot-shank-diameter-7-mm-head-d-product-6530173.html
[WUR]: https://wurthlac.com/product/170538/5mm-x-7mm-x-10mm-High-Speed-Steel-Confirmat-Step-Drill-Bit
[WCS]: https://en.wikipedia.org/wiki/Confirmat_screw
[WW2]: https://woodweb.com/knowledge_base/How_many_confirmats.html
[WW3]: https://woodweb.com/knowledge_base/Confirmat_screw_spacing.html
[WW4]: https://woodweb.com/knowledge_base/Dowel_drilling_and_use_guidelines.html
[WW5]: https://woodweb.com/knowledge_base/Dowel_case_joinery_guidelines.html
[HETD]: https://shop.hettich.com/tj_RU/Verdere-producten/Schap--legplankdragers--rails-en-consoles/legplankdrager/legplankdrager-Duplo%2C-%C3%B8-5-mm%2C-staal-vernikkeld/p/46642
[HETG]: https://shop.hettich.com/lv_EN/p/47609
[HETDIY]: https://shop-diy.hettich.com/de_EN/-/Push-in-shelf-supports-with-pin/bp/variant6988203281318
[HAF282]: https://homedecorhardware.com/hf-282-24-710.html
[HWT]: https://www.hwt-pro.com/en/shelf-wardrobe-fittings/shelf-supports/wooden-shelf-supports/3562/haefele-shelf-support-h3138-for-wood-oe-5-mm-with-shelf-lock
[SAG]: https://woodbin.com/calcs/sagulator/
[PUR]: https://docs.lib.purdue.edu/dissertations/AAI3075653
[FWW]: https://www.finewoodworking.com/SkillsAndTechniques/SkillsAndTechniquesArticle.aspx?id=28101
[OFT]: https://www.oferteo.pl/artykuly/projekt-szafy-na-wymiar
[CASW]: https://www.castorama.pl/projektujemy-szafe-wnekowa-ins-127.html
[HOU]: https://www.houzz.com.au/magazine/how-to-plan-your-new-wardrobe-like-a-pro-stsetivw-vs~44357655
[CIOP]: https://nop.ciop.pl/opracowane/M3-3.htm

- PFL: https://www.pfleiderer.com/file_pim/Dokumente/dane-techniczne-decoboard-p2-im0039484.pdf
- SKP2: https://www.swisskrono.com/pl-en/products/interiors/particle-boards/technical-data/
- SKMDF: https://www.swisskrono.com/pl-en/products/interiors/mdf-boards/technical-data/
- KRO: https://kronospan.com/en_cz/decors/view/kronodesign/standard/K016
- EGG: https://downloads.egger.com/static/uk/TD_EGGER_Eurodekor_update_en.pdf
- EGGnbs: https://source.thenbs.com/product/egger-eurodekor-faced-chipboard/fXnfWXU2nRQLPvyH39vBs1/6zDMVGMr9YMoTVCB1j6Fji
- KB1: https://kb.pl/porady/wybieramy-plyty-laminowane-rodzaje-ceny-zastosowanie-opinie-porady
- KB2: https://kb.pl/materialy-budowlane/plyty-budowlane/przeglad-plyt-pilsniowych-rodzaje-ceny-opinie-zastosowanie/
- KB3: https://kb.pl/meble/inne-meble/cennik-ciecia-plyt-meblowych-zobacz-ile-zaplacisz-za-usluge/
- KB4: https://kb.pl/meble/szafy/jak-zrobic-szafe-wnekowa-samodzielnie/
- KB5: https://kb.pl/meble/szafy/jak-zaprojektowac-garderobe/
- MUR1: https://muratordom.pl/wnetrza/projekty-i-aranzacje/szafa-na-wymiar-projekt-szafy-aa-9ogb-LoTS-byfF.html
- MUR2: https://muratordom.pl/wnetrza/projekty-i-aranzacje/jak-zorganizowac-garderobe-praktyczne-wskazowki-i-dokladne-wymiary-aa-RHLN-U1nz-Rz2p.html
- CEN1: https://cenauslug.pl/kalkulatory/kalkulator-formatek-szuflad-meblowych-wylicz-wymiary-elementow-w-mm
- CEN2: https://cenauslug.pl/kalkulatory/kalkulator-powierzchni-plyt-meblowych-oblicz-m2-materialu-na-szafki
- CEN3: https://cenauslug.pl/poradniki/najczestsze-bledy-przy-samodzielnym-montazu-mebli-modulowych-i-jak-ich-uniknac
- CEN4: https://cenauslug.pl/problem/odstajaca-tylna-plyta-w-szafie
- CDO: https://centrumdrewnaioklein.pl/blog/wymiary-plyty-meblowej-standardowe-formaty-grubosci-i-waga/
- HDF1: https://www.hornbach.ro/conf/placa-hdf-kronospan-2800x2070x3-mm-alb/7615423/
- BOM: https://www.bomar.grajewo.com/?p=9946
- MET: https://www.metsagroup.com/contentassets/42b1c1d79c43410c8762dcd1c6cc31e1/metsa_wood_birch_product_datasheet_en.pdf
- NIL: https://cdn.shopify.com/s/files/1/0578/1861/1764/files/Birch_Plywood_Technical_Data_By_Nilam_Makmur.pdf
- WKI: https://www.wki.fraunhofer.de/en/departments/qa/profile/news/certification-reach.html
- WCN: https://woodconnect.eu/blog/plyta-meblowa-na-wymiar-jak-zamowic-dociete-formatki-krok-po-kroku
- RKK: https://rozkrojkuchni.pl/poradnik/rozkroj-plyty-meblowej
- SHD: https://sklejka-hdf.pl/blog/precyzyjne-ciecie-plyt-meblowych-jak-uzyskac-idealne-formatki-na-wymiar/
- TMX: https://tomexmeblowy.pl/narzedzia-online/kalkulator-rozkroju-plyty/
- OST1: https://www.ostermann.eu/en/advice/services/expert-advice/edgings/for-each-project-the-right-edging
- OST2: https://web.ostermann.eu/mamdata/PDF_Daten/Technische_Merkblaetter/Kanten/ABS-Kanten/ABS_Kanten_TM-PL_08_2021_ipdf_dase.pdf
- OSTH: https://www.ostermann.eu/en_IE/product/back-panel-h-profile-8-mm-with-t-bar
- OSTG: https://www.ostermann.eu/en_GB/product/glass-shelf-support-hettich-with-tilt-prevention
- REH: https://interior.rehau.com/downloads/1751942/prospekt-obrzeza-raukantex.pdf
- HRX: https://www.hranipex.com/en/product/hd-275014-abs-edge-birch-ojcow-pore-1033
- CAS2: https://www.castorama.pl/obrzeze-blatowe-fola-pcv-22-x-2-mm-bialy/3663602218234_CAPL.prd
- HOE: https://wtp.hoechsmann.com/en/lexikon/pdf/fel_g330_pl_2012.pdf
- TKM: https://ucpcdn.thyssenkrupp.com/_binary/UCPtkBAMXPoland/614c17dd-e5c3-40bc-b680-eb5f3dcf7dff/Uslugi-serwisowe-tworzywa-sztuczne-katalog.pdf (this is the thyssenkrupp plastics service catalogue [!])
- OPT: https://wooddesigner.org/opticuts-optimization-parameters/
- MXC: https://knowledge.maxcutsoftware.com/help/sheet-trim-settings
- NOB: https://www.nobilia.de/fileadmin/assets/downloads/nobilia-Technische-Produktbeschreibung-pl.pdf
- WWK: https://www.woodworker.de/forum/threads/kastenm%C3%B6bel-nut-f%C3%BCr-r%C3%BCckwand.105826/post-636109
- WD1: https://wooddesigner.org/forum/polyboard/back-panel-groove/
- WW1: https://woodweb.com/knowledge_base/Recessed_or_flush_cabinet_backs.html
- HET796: https://shop.heesundpeters.com/media/30/2d/ea/1737720540/bk_796.pdf
- HETF: https://shop.hettich.com/mk_RU/Further-products/Plinth-adjustment-fittings/Height-adjustable-leg-Euro%2C-450-kg-each/Levelling-foot-Euro%2C-100-mm/p/71840
- GTVL: https://gtv.com.pl/en/produkt/NM-SQ40ADJ-100
- GTV1: https://www.gtv.com.pl/images/products_files/Karta_techniczna_2020_376-387_OVERLINE.pdf
- GTVC: https://gtv.com.pl/en/produkt/WK-CAM-15-12-D
- STN: https://normy.normoff.gov.sk/norma/135304/nahlad
- ITEH: https://standards.iteh.ai/catalog/standards/cen/260b7521-1c79-49e5-a28f-d8c29ef3bb23/en-14749-2016-fpra1
- EN16337: https://standards.iteh.ai/catalog/standards/cen/1b1ba3b3-87ab-4d92-9aee-3c677c5d744e/en-16337-2013
- CAT1: https://catas.com/uploads/media/catas-tabellanormemobilieng.pdf?v3.1
- CAT2: https://catas.com/uploads/media/mobili-e-ripiani-imbarcati-alcune-considerazioni-eng.pdf
- IKEA1: https://www.ikea.com/ie/en/files/pdf/ce/60/ce603a6a/pax-wardrobe-ceiling-height-clearance-a5.pdf
- IKEA2: https://www.ikea.com/ie/en/customer-service/knowledge/articles/5042fe04-6609-4fdf-96fb-bd2f5e0d385e.html
- IKEA3: https://www.ikea.com/global/en/our-business/our-view-on/clothing-storage-unit-furniture-stability
- IKEA4: https://www.ikea.com/in/en/customer-service/knowledge/articles/1b535900-1570-4df8-9a95-105268a76456.html
- IKEAKR: https://www.ikea.com/kr/en/customer-service/product-support/assembly-guides
- FC: https://www.fastcompany.com/3052604/how-ikea-designs-its-infamous-instruction-manuals
- VIG: https://www.viget.com/articles/what-ux-designers-can-learn-from-ikea/
- W32: https://en.wikipedia.org/wiki/32_mm_cabinetmaking_system
- H713: https://files.hafele.co.uk/CatalogFiles/www/23T7-13.pdf
- H716: https://files.hafele.co.uk/CatalogFiles/www/23T7-16.pdf
- H717: https://files.hafele.co.uk/CatalogFiles/www/23T7-17.pdf
- H718: https://files.hafele.co.uk/CatalogFiles/www/23T7-18.pdf
- H726: https://files.hafele.co.uk/CatalogFiles/www/23T7-26.pdf
- HUS: https://s3.amazonaws.com/s3-absupply-net/pdf/hafele/001-24-426-connectors-and-shelf-supports-connectors-s11-16-s11-17-s11-31-s12-93.pdf
- HETS: https://shop.hettich.com/de_NL/Further-products/Assembly-machinery/Drills-and-bits-for-hand-and-pillar-drills/Wood-drill-bit-with-cylindrical-shaft/Stepped-drill%2C-5-mm/p/19446
- DKH: https://www.dkhardware.com/hafele-26444180-confirmat-connector-self-countersinking-with-tapered-tip-pz-cross-slot-shank-diameter-7-mm-head-d-product-6530173.html
- WUR: https://wurthlac.com/product/170538/5mm-x-7mm-x-10mm-High-Speed-Steel-Confirmat-Step-Drill-Bit
- WCS: https://en.wikipedia.org/wiki/Confirmat_screw
- WW2: https://woodweb.com/knowledge_base/How_many_confirmats.html
- WW3: https://woodweb.com/knowledge_base/Confirmat_screw_spacing.html
- WW4: https://woodweb.com/knowledge_base/Dowel_drilling_and_use_guidelines.html
- WW5: https://woodweb.com/knowledge_base/Dowel_case_joinery_guidelines.html
- HETD: https://shop.hettich.com/tj_RU/Verdere-producten/Schap--legplankdragers--rails-en-consoles/legplankdrager/legplankdrager-Duplo%2C-%C3%B8-5-mm%2C-staal-vernikkeld/p/46642
- HETG: https://shop.hettich.com/lv_EN/p/47609
- HETDIY: https://shop-diy.hettich.com/de_EN/-/Push-in-shelf-supports-with-pin/bp/variant6988203281318
- HAF282: https://homedecorhardware.com/hf-282-24-710.html
- HWT: https://www.hwt-pro.com/en/shelf-wardrobe-fittings/shelf-supports/wooden-shelf-supports/3562/haefele-shelf-support-h3138-for-wood-oe-5-mm-with-shelf-lock
- SAG: https://woodbin.com/calcs/sagulator/
- PUR: https://docs.lib.purdue.edu/dissertations/AAI3075653
- FWW: https://www.finewoodworking.com/SkillsAndTechniques/SkillsAndTechniquesArticle.aspx?id=28101
- OFT: https://www.oferteo.pl/artykuly/projekt-szafy-na-wymiar
- CASW: https://www.castorama.pl/projektujemy-szafe-wnekowa-ins-127.html
- HOU: https://www.houzz.com.au/magazine/how-to-plan-your-new-wardrobe-like-a-pro-stsetivw-vs~44357655
- CIOP: https://nop.ciop.pl/opracowane/M3-3.htm

