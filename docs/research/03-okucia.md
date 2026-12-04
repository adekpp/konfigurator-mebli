# Research 03 — zawiasy, szuflady, wyposażenie szafy, drzwi przesuwne

> Wzory producentów: Blum/Hettich/GTV (zawiasy), GTV/Blum/Hettich (szuflady), drążki i windy, systemy drzwi przesuwnych Laguna/Sevroll/Komandor/Häfele/Hettich.
>
> Raport źródłowy w języku angielskim, przygotowany podczas researchu 2026-12-04 (agent badawczy, WebSearch/WebFetch).
> Polskie streszczenie i decyzje: `docs/plan-wdrozenia.md` (załączniki A–C) oraz `docs/adr/`.
> Wartości oznaczone [!], [?] lub UNVERIFIED wymagają weryfikacji przed użyciem w produkcji (flaga `verified: false` w katalogu).

---

# Wardrobe hardware research: Polish/EU parametric configurator (v1)

Every value carries a tag and source IDs:
- **[M]** comes from a manufacturer document.
- **[G]** is general or trade practice.
- **[?]** is uncertain or inferred and must be checked before production.

The source IDs map to URLs in §0. All dimensions are in mm.

**Notation:**
- **LW / LB:** inner carcass width (szerokość wewnętrzna / światło korpusu).
- **NL:** nominal runner length (długość nominalna prowadnicy).
- **KD:** side-panel thickness.
- **B / C:** cup edge distance, i.e. from the cup edge to the door edge.
- **H:** mounting-plate height.
- **FA:** overlay.
- **T:** door thickness.
- **Sliding doors:** S or D = opening width, H = opening height, n or N = number of leaves.

## 0. Source index

| ID | Source | URL |
|---|---|---|
| B1 | Blum Concealed Hinges catalogue 2019 | https://www.tmhardware.com/products/catalogs/Blum%20Hinges%20Catalog.pdf |
| B2 | Blum 2024 catalogue, minimum gaps | https://publications.blum.com/2024/catalogue/en/77/ |
| B3 | Blum hinge count | https://ea.blum.com/en/number-of-hinges/ |
| B4 | Blum hinge count, heavy doors | https://publications.blum.com/2024/catalogue/da/119/ |
| B5 | Blum load basis, door width 600 | https://publications.blum.com/2022/catalogue/en/73/ |
| B6 | TANDEMBOX antaro brochure | https://www.ldlonline.co.uk/media/wysiwyg/others/media/tandembox-antaro.pdf |
| B7 | LEGRABOX | https://publications.blum.com/2022/catalogue/ko/207/ |
| B8 | MOVENTO | https://ea.blum.com/en/building-a-movento-drawer/ |
| B9 | Blum CLIP top installation guide (distributor) | https://www.onepointesolutions.com/wp-content/uploads/2021/03/110°-FULL-OVERLAY-SELF-CLOSING-BLUM-HINGES-w-BLUMOTION.pdf |
| H1 | Hettich Sensys brochure | https://www.hettich.com/fileadmin/Media_Center/Catalogue/Sensys_Brochure_1121__918941701_US_Pattern.pdf |
| H2 | Hettich ArciTech assembly instructions (MTA) 2024 | https://web.ostermann.eu/mamdata/PDF_Daten/999_Hettich/999-2_Schubkastensysteme/999-2-1_ArciTech/MTA_934962600_AT_gesamt.pdf |
| H3 | Hettich ArciTech H78 sheet | https://zeg-holz.de/media/12/83/c5/1769117947/934ATHB9150630MO_00251_04_000.pdf |
| H4 | Hettich oval-rail centre bearing (41 mm) | https://shop-diy.hettich.com/de_EN/Hettich/Cabinet-interior-fittings-%26-Accessories/Cabinet-tubes-%26-Cabinet-tube-bearing/Wardrobe-rail-center-bearingt-for-oval-wardrobe-rails%2C-Distance-41-mm%2C-%C3%98-15-30-mm%2C-die-cast-zinc-white/p/9120560 |
| H5 | Hettich sliding catalogue NZ 2020 (seen via search, not opened) | https://archipro.com.au/assets/MemberUploads/Hettich-NZ-Sliding--Folding-Door-System-Catalogue-2020.pdf |
| H6 | Hettich TopLine L running-profile MTA (host now refuses connections) | https://web2.hettich.com/hbh/addon/montage/MTA_Laufprofil_fuer_TL_L_und_22.pdf |
| G1 | GTV Axis Pro sheet 06/24 | https://api2.gtv.com.pl/pimcore/assets/attachments/instrukcja/Axis_Pro_karta%20techniczna%2006_24.pdf |
| G2 | GTV runners catalogue | https://gtv.com.pl/wp-content/uploads/2024/04/GTV-Prowadnice.pdf |
| G3 | GTV wardrobe lift | https://gtv.com.pl/en/produkt/PG-ST8311520 |
| G4 | GTV wardrobe lift | https://gtv.com.pl/en/produkt/PG-GA4560-20 |
| G5 | GTV ELITE trouser rack | https://gtv.com.pl/en/produkt/WG-WSPOD80-10 |
| P1 | Blum/GTV hinge tables (belmeb) | https://www.belmeb.pl/blog/ile-zawiasow-na-front-n43 |
| F1 | HAWA-COMBINO 35 IF | https://files.hafele.co.uk/CatalogFiles/www/25S1-50.pdf |
| F2 | Häfele Slido F-Line42 50A | https://files.hafele.co.uk/CatalogFiles/www/25S1-63A.pdf |
| F3 | Häfele Slido F-Line18 50A | https://files.hafele.co.uk/CatalogFiles/www/25S1-70.pdf |
| F4 | Häfele panel weights (LIBRA page) | https://files.hafele.co.uk/CatalogFiles/www/25S1-82.pdf |
| F5 | Häfele pull-down rails (retailer) | https://www.independent4life.co.uk/hafele-pull-down-wardrobe-rail-1-6-8kg-load-620-950mm-chrome-black/ and https://www.independent4life.co.uk/hafele-pull-down-wardrobe-rail-5-15kg-870-1190mm-widths-chrome-black/ |
| F6 | Häfele Servetto | https://files.hafele.co.uk/CatalogFiles/www/20D2-66.pdf |
| L1 | Laguna RAMA on GAMA | https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf |
| L2 | Laguna OMEGA 19 GAMA SLIM | https://instrukcje.laguna.pl/wp-content/uploads/omega_19_gama_slim.pdf |
| S1 | Sevroll Gemini 18 (Linia/Fiona/Oaza) | https://demos-trade.sk/product-file/download/55390 |
| S2 | Sevroll ERGO (search snippet only) | https://demos-trade.cz/product-file/download/55387 |
| K1 | Komandor Kallisto 29 | https://hurtownia.komandor.pl/podkarpackie/wp-content/uploads/2018/05/Kallisto-instrukcja.pdf |
| N1 | nobilia technical description (PL) | https://www.nobilia.de/fileadmin/assets/downloads/nobilia-Technische-Produktbeschreibung-pl.pdf |
| M1 | Muratordom, walk-in wardrobe sizes | https://muratordom.pl/wnetrza/projekty-i-aranzacje/jak-zorganizowac-garderobe-praktyczne-wskazowki-i-dokladne-wymiary-aa-RHLN-U1nz-Rz2p.html |
| M2 | Muratordom, made-to-measure wardrobe | https://muratordom.pl/wnetrza/projekty-i-aranzacje/szafa-na-wymiar-projekt-szafy-aa-9ogb-LoTS-byfF.html |
| T1 | Toolstation centre support (retailer) | https://www.toolstation.com/rothley-oval-wardrobe-rail-centre-support-bracket/pAE336 |
| C1 | cenauslug sliding-door calculator | https://cenauslug.pl/kalkulatory/kalkulator-drzwi-przesuwnych-do-szafy-oblicz-wymiary-skrzydel-w-mm |

---

## 1. Hinged doors (drzwi rozwierne) and concealed hinges (zawiasy puszkowe)

### 1.1 Drilling geometry [M]

| Parameter | Blum CLIP top BLUMOTION 110° | Hettich Sensys 8645i |
|---|---|---|
| Cup (puszka) | Ø35, depth 13 (B1 p.12) | Ø35, depth 12.8 (H1) |
| Cup edge distance B / C | 3–7. At B=3 the cup centre is 20.5 from the door edge (B1, B9) | 3–7 (H1) |
| Fixing pattern | 45 × 9.5; screw-on, press-in, INSERTA or EXPANDO (B1) | TB 45 × 9.5 with Ø8×11 dowels; TH 52 × 5.5 alternative (H1) |
| Door thickness | ≤26 (110°); ≤24 (155°) (B1 p.12, p.15) | 15–24 (H1) |
| Mounting plate (prowadnik) | Holes on the 37 line, 32 apart, Ø5 (EXPANDO). Plates 174H7100E / 175H3100 (US catalogue part numbers), cam height adjustment ±2 (B1 p.26) | Same 37/32 system (H1) |
| Inset plate setback | 38.5 + T (B1 p.12, p.16) | – |
| Adjustment | Side ±2, height ±2 (cam), depth +3/−2 (B1 p.9) | Side ±2, height ±2, depth −2/+3 (H1, N1) |

Blum article numbers (B1 p.12):
- **Full overlay:** 71B3550 (screw-on), 71B3580 (press-in), 71B3590 (INSERTA).
- **Half overlay:** 71B3650 / 3680 / 3690.
- **Inset:** 71B3750 / 3780 / 3790.
- **86° angle restriction clip:** 70T3553, for doors against a wall.

### 1.2 Overlay formulas

**Blum [M] (B1 p.12):** FA = X + B − H.
- X = 11 for the straight arm, 1.5 for the half-cranked arm, −7 for the full-cranked arm on a 0 plate.
- A negative FA is an inset reveal.

| Variant | Plate H | FA at B=3…7 | Door protrusion P at 90° | Side-arm protrusion S |
|---|---|---|---|---|
| Full overlay | 0 | 14–18 | 12 | 21.5 |
| Full overlay | 3 | 11–15 | 15 | 24.5 |
| Full overlay | 6 | 8–12 | 18 | 27.5 |
| Full overlay (frameless only) | 9 | 5–9 | 21 | 30.5 |
| Half overlay | 0 | 4.5–8.5 | 21.5 | 31 |
| Inset | 0 | reveal 4 / 3 / 2 / 1 (B=3–6) | 30 | 39.5 |

Two doors on one partition of width W leave a gap of W − 2·FA. B1 gives: W16 → 7 / 5 / 3 / 1; W19 → 10 / 8 / 6 / 4 / 2.

**Hettich Sensys [M] (H1):** plate distance D, which is embossed on the plate:
- Full overlay: D = C + 12.5 − A.
- Half overlay: D = C + 3 − A.
- Inset: D = C − 4 + F.

(A = overlay, F = reveal.)

**Configurator rules [G], derived from B1:**
- **Full overlay:** FA = KD − 1.5, so B = FA − 11 on a 0 plate. KD 18 → B = 5.5; KD 16 → B = 3.5.
- **Half overlay** with a 3 mm centre gap: FA = (KD − 3)/2, so B = FA − 1.5. KD 18 → B = 6.
- **Inset** with reveal r: B = 7 − r.

### 1.3 Gaps (szczeliny / fugi)

Blum minimum reveal for a square edge with r = 1 [M] (B1 p.12–13; current table in B2):

| B \ T | 16 | 19 | 22 | 24 | 26 |
|---|---|---|---|---|---|
| 3 | 0.5 | 1.0 | 1.8 | 2.7 | 4.3 |
| 5 | 0.5 | 0.9 | 1.7 | 2.4 | 3.4 |
| 7 | 0.5 | 0.9 | 1.6 | 2.2 | 3.0 |

Sensys minimum reveal [M] (H1), for C = 3–7: T16 0.3; T18 0.6; T19 0.7–0.8; T22 1.5–2.2.

**Polish trade practice [G], no manufacturer source found:**
- Joints are 2–3 mm; use 3 as the default.
- One overlay door: W = KB − 3, H = KH − 3.
- Two doors on one carcass: each W = (KB − 6)/2, i.e. 1.5 at each outer edge plus a 3 mm centre gap.
- 3 mm stays above the Blum minimum for T ≤ 22 and leaves room for ±2 adjustment.

### 1.4 Hinge count, door weight and size

| Door height | Blum (B3, P1, B4) | GTV (P1) |
|---|---|---|
| ≤700 (Blum) / ≤800 (GTV) | 2 hinges, 4–6 kg | 2 hinges, 4–6 kg |
| ≤1500 | 3, 6–12 kg | 3, 6–12 kg |
| ≤2200 (Blum) / ≤2000 (GTV) | 4, 12–17 kg | 4, 12–17 kg |
| ≤2500 | 5, ≤22 kg | 5, 17–20 kg |
| Heavier | 6 for ≤27 kg; 7 for ≤32 kg (B4) | – |

- Blum's figures assume a 600 mm door width (B5). At about 650 mm, add one hinge (B3).
- The distance between the top and bottom hinges must be greater than the door width (B1 p.18).
- GTV wide-angle hinges (door width ≤450) carry 3–4.5 / 4.5–9 / 9–12.5 / 12.5–15 kg for the same height bands (P1).

**Door weight [M]:**
- Chipboard: 16 mm = 11.0 kg/m²; 19 mm = 13.0 kg/m². MDF 19 mm = 15.1 kg/m² (F4).
- 18 mm chipboard ≈ 13.0 kg/m², implied by Komandor's 50 kg = 3.85 m² (K1).
- Example: a 2400 × 600 × 18 door weighs about 18.7 kg, so it needs 5 hinges with either Blum or GTV.

**Size and positions:**
- Default maximum width for a hinged wardrobe door: 600 mm, or 650 mm with an extra hinge [G] (B3/B5).
- Bottom hinge cup centre at least 76–102 mm (3–4") from the door edge [M] (B9).
- Default positions [G]: 100 mm from the top and bottom, with the rest evenly spaced. Shift a hinge by 20–40 mm to avoid shelves, rails and partitions.

### 1.5 Hinge intrusion and internal drawers

- **Standard 110° full overlay on a 0 plate:** the door intrudes 12 mm into the opening at 90°, and the hinge arm takes 21.5 mm from the side panel (B1) [M].
- **Blum 155° zero-protrusion hinge 71B7550:** P = −2.3 at 90°. Blum lists it "for use in cabinets with interior roll-outs", for T ≤ 24, recommending a 0 or 3 mm plate (B1 p.15) [M].
- **Blum 125° zero-protrusion hinge (T ≤ 30):** P = −1.7 (B1 p.18) [M].
- **nobilia** uses Sensys 165° hinges on doors in front of internal drawers (N1) [M].
- **Hettich ArciTech** gives EB = 15 / 13 / 12 for KD = 16 / 18 / 19, so KD + EB = 31 always (H2, H3). EB looks like the spacer (installation) width needed to clear the hinge [?]. I could not confirm whether it applies to inner drawers only.
- **Spacer rule [G], derived:** use a spacer (listwa dystansowa) of at least P + 3 (about 15 mm) where no hinge is level with the drawer. Use at least S + 3 (about 25 mm) where a hinge is level with it. Better still, use zero-protrusion hinges. M2 also says to set pull-outs "a few cm" in from the side panel.

---

## 2. Drawers (szuflady) and runners (prowadnice)

### 2.1 Ball-bearing slides, 45 mm (prowadnice kulkowe H45), budget option

**[M], from GTV:**
- Box outer width SKW = LW − 2 × 12.7 = LW − 25.4 (G2).
- Box width must not exceed NL for proper running (G1, G2).

**Box built from 16 mm board plus 3 mm HDF [G]:**
- Sides: NL × hb.
- Front and back pieces between the sides: (SKW − 32) × hb.
- HDF bottom nailed underneath: about SKW × NL, trimmed by 1–2.
- Box height hb = front height − 30…40.
- Inner carcass depth ≥ NL + 10.
- Slide front end: 2–3 behind the carcass edge for overlay fronts; T + 2 for inset fronts.
- Typical NL range: 250–600 in 50 mm steps.

### 2.2 Metal box systems (cutting sizes for 16 mm chipboard)

| System | Base | Back | Other |
|---|---|---|---|
| **Blum TANDEMBOX antaro** [M] (B6) | (LW − 75) × (NL − 24); NL − 22 with a steel back | LW − 87 wide; height N 69 / M 84 / K 116 / C 167 / D 199 | NL 270–650 (N only 400–550); loads 30 / 65 kg; inner depth LT ≥ NL + 3; minimum opening N 82.5 / M 98.5 / K 130.5; inner drawer 136.5 (106 with handle ZIF.80M7); inner-drawer front piece LW − 132; cross gallery LW − 122; front fixing holes Ø10 × 12 deep |
| **Blum LEGRABOX** [M] (B7) | (LW − 35) × (NL − 10) | LW − 38 wide; heights not confirmed [?] | LT ≥ NL + 3 |
| **Blum MOVENTO**, wooden box [M] (B8) | – | – | Inner drawer width LW − 42; side length NL − 10; sides ≤16; runner recess ≥12 high, ≤15 deep |
| **Hettich ArciTech** [M] (H2) | BL = NL − 24.5; BB = LB − 2·EB − 52.5 | RB = LB − 2·EB − 64. Height RH: H94 → 84.5, H126 → 116.5, H186 → 176, H218 → 208, H250 → 240, H282 → 272; H78 → 68.5 (H3) | LT ≥ NL + 3; runner holes at 37 and 37 + b1, with b1 = 128 / 160 / 192 / 192 / 192 / 224 / 256 / 288 for NL 270 / 300 / 350 / 400 / 450 / 500 / 550 / 650 (H3); screws Ø6×14 or Ø4×16. The older sheet (H3) gives −52 / −63.5 [?]. EB meaning: see §1.5 |
| **GTV Axis Pro** [M] (G1) | Not in the PDF text [?] | – | Heights 84 / 116 / 167 / 199; NL 250–600; 40 kg; 14 mm side; width ≤ NL, otherwise add a synchroniser (rod = LW − 127); inner-drawer panels labelled LW − 80 / LW − 100 (roles not labelled [?]) |

### 2.3 Internal drawers (szuflady wewnętrzne)

**Behind hinged doors:** see §1.5. TANDEMBOX inner-drawer front piece = LW − 132 (B6).

**Behind sliding doors [G]:**
- Keep drawer fronts behind the track zone. A two-lane track is 77.2 deep (Laguna GAMA, L1 [M]) or 79 (nobilia, N1 [M]).
- Default set-back: about 90–100 from the carcass front [?].
- Place partitions under the door overlaps, so a single door uncovers the whole drawer bay.
- Drawer width ≤ door width − handle profiles − overlap.
- Komandor Kallisto: partitions are at least 28 mm shallower than the ceiling panel (K1) [M].

---

## 3. Wardrobe interior hardware (wyposażenie szafy)

| Item | Value | Source |
|---|---|---|
| Oval rail (drążek owalny) | 30×15 steel or aluminium tube, end supports (wsporniki). Hettich centre bearing hangs from the shelf, rail 41 below it | H4 [M] |
| Round rail | Ø25 | [G] |
| Unsupported span | Add a centre support above 1000 | T1 (retailer) [G] |
| Rail length | Clear width − 2…4, depending on the end socket | [G ?] |
| Rail below shelf | 40–60, to clear hanger hooks | [G], H4 |
| Rail in depth | Centred in the inner depth; hanging needs 55–60 of depth | M1, M2 [G] |
| Rail heights from floor | Long garments 1.5–1.7 m; jackets 1.2 m; trousers and shirts 1.0 m. Rails are typically 450–1200 long | M1 [G] |
| Shelves | Depth 350–400; spacing 250–380; first shelf from 900. Shoes: spacing 170–200 (boots 450) | M1 [G] |
| Wardrobe depth | 600 for perpendicular hanging; 700 recommended for a niche | M1, M2 [G] |
| GTV lift 83/115 (winda / pantograf) | Inner width 875–1200; 8 kg; height 875 | G3 [M] |
| GTV lift 45/60, gas strut | Inner width 545–700; 9 kg in the spec table but 12 kg in the description [?]; height 875 | G4 [M] |
| Häfele pull-down rails | 620–950 wide, 1.6–8 kg, minimum installation height 880. Also 870–1190 wide, 5–15 kg | F5 (retailer) |
| Häfele Servetto | Installed height 850; 1.6–10 kg | F6 [M] |
| GTV ELITE trouser rack 800 (spodniarka) | Inner width 760–818; depth 483. Series in 600–900, with 60 mm adjustment (the 600 fits 560–618); minimum carcass depth 500 | G5 [M] |

The GTV model names ("45/60", "83/115") do not match the inner widths listed for those models [?]. I found no technical data for Rejs, for pull-out rails (wieszak wysuwany) or for tie racks (krawaciarka). Treat lengths of 300–500 under a shelf as [G].

---

## 4. Sliding doors (drzwi przesuwne)

In Polish made-to-measure wardrobes, Laguna, Sevroll and Komandor dominate. Valcomp sells mostly DIY kits, and Raumplus is the premium option [G]. I found no public cutting formulas for Valcomp or Raumplus.

### 4.1 Laguna RAMA on GAMA track (framed; 16/18 board or 4 mm mirror/glass) [M] (L1)

| n | Board width bP | Mirror width bL |
|---|---|---|
| 2 | (S − 12)/2 | (S + 5)/2 |
| 3 | (S − 2)/3 | (S + 25)/3 |
| 4 | (S + 9)/4 | (S + 45)/4 |
| 5 | (S + 20)/5 | (S + 65)/5 |
| 6 | (S + 31)/6 | (S + 85)/6 |
| 7 | (S + 41)/7 | (S + 104)/7 |
| 8 | (S + 52)/8 | (S + 124)/8 |

- Board height hP = H − 128; mirror height hL = H − 119.
- Vertical handle LR = H − 47.
- Top/bottom rails and connector R = bP − 29 for board, bL − 38 for mirror.
- The double GAMA track is 77.2 deep.

### 4.2 Laguna OMEGA 19 on GAMA with SLIM fittings (19 mm board) [M] (L2)

- hP = H − 49.
- bP = (S + 29)/2, (S + 61)/3, (S + 94)/4, (S + 126)/5, (S + 158)/6, (S + 190)/7, (S + 222)/8.
- C-profile R = bP − 51; handle LR = H − 47.

### 4.3 Sevroll Gemini 18 (18 mm laminated board, ≤50 kg per leaf) [M] (S1)

- **Leaf width:** d = (D − 3 + Z)/N.
  - Z = 17·(N − 1) for the Linia handle, or 31·(N − 1) for Fiona/Oaza.
  - For 2+2 four-leaf fronts: d = (D/2 + 14)/2 (Linia) or (D/2 + 28)/2 (Fiona/Oaza).
- **Leaf height:** h = H − 42, or H − 44 with soft-close (Mini SV / Top SV / Central SV).
- **Board:** hp = h − 2; dp = d − 7.
- **Profiles:** handle length = h. The bottom angle profile is dk = d − 33 or d − 48, depending on the profile line.
- **Tracks:** stock lengths 1.70 / 2.35 / 3.00 / 4.05 / 6.00 m.
- Sevroll ERGO reportedly uses dp = d − 3 (S2) [?]. I could not verify the Slim Line formulas [?].

### 4.4 Komandor Kallisto 29 (frameless 16–19 mm, 2 leaves) [M] (K1)

**Formulas:**
- Opening height WWO = WZ − 92.
- Door height DDO = WWO + 62.
- Leaf width SSD = (SZ + 20)/2.
- Board length = DDO.
- Board width = SSD − 2 with vertical profiles, or SSD if edge-banded.
- Track length = SWO − 1.

(WZ = box height, SZ = built-in width, SWO = opening width.)

**Limits:**
- 50 kg per leaf, which equals 3.7 m² at 19 mm, 3.85 m² at 18 mm, 4.4 m² at 16 mm.
- Leaf height 1800–2750; leaf width 400–1400.

**Box construction:**
- Ceiling panel sits 80 below the opening.
- Ceiling panel ≥18 thick up to 2000 wide, ≥28 above that.
- One supporting partition per running metre.
- Plinth 50 high, set back 53–55.
- On the outer leaf's side, the box side panel is 32 longer than on the inner leaf's side.

**Soft-close (UNO, at least one per leaf):** outer leaf at SWO/2 − 28; inner leaf at SWO/2 − 3.

### 4.5 Frameless premium systems

| System | Key data | Source |
|---|---|---|
| HAWA-COMBINO 35 IF (inset doors, 19 mm) | ≤35 kg; height ≤2200; width ≤1200. Door width (IA = internal cabinet width): (IA + 26)/2 for 2 doors, (IA + 56)/3 for 3 doors. The aluminium/wood labels on these formulas are ambiguous in the PDF [?]. Height adjustment ±3; tracks 2.5 / 3.5 m | F1 [M] |
| Häfele Slido F-Line42 50A (overlay) | 20–50 kg; doors 16–22 thick. Door height = IH + E + N + 24 (IH = inner height, E = top-panel thickness, N = base-panel thickness). Door offset 30; recommended overlap 20; X = G + 51 (G = overlap on side panel) | F2 [M] |
| Häfele Slido F-Line18 50A (bottom-running) | 50 kg; doors ≥16 thick when recess-mounted; width ≥380 with soft/self-close; height adjustment ±4 | F3 [M] |
| Hettich TopLine L (overlay, 2–3 doors) | ≤50 kg; height ≤2600; width 700–1500; 10 mm centre reveal for glass. C = 32 − overlay; Y = 48 − C. Width formula not retrieved [?] | H5, H6 [M] |

### 4.6 Planning rules

- **Track depth:** 40 / 79 / 117 for 1 / 2 / 3 lanes. Floor track is 6 high, ceiling track 40 high. Doors 700–2600 × 500–1200 (N1) [M].
- **Rule of thumb:** about 4 cm per lane, plus 10 cm for comfortable use (M2) [G].
- **Usable depth** = carcass depth − track zone. Hanging clothes need ≥550–600, so the niche should be 650–700 (M1, M2) [G].
- **Number of leaves:** n = ceil(S / 1000), minimum 2. Typical leaves are 1000–1300 wide and 2300–2400 high (M1). For a 1000–1500 opening, use 2 leaves (C1) [G].
- **Partitions** go under the overlap centres [G].
- **Built-in fillers (blendy / listwy maskujące):** 20–50 wide, scribed to the wall, with the door overlapping by ≥10 [G ?].
- **Prices [?]:** I found no prices per system or per m².
  - Oferteo 2025: 1500–2500 PLN per running metre of fitted wardrobe (https://www.oferteo.pl/artykuly/projekt-szafy-na-wymiar).
  - kb.pl: average fitted wardrobe 3747 PLN, materials only (https://kb.pl/cenniki/szafy-na-wymiar/).

---

## 5. Installation

**Hinged doors:**
1. Bore the Ø35 cup at B, 13 deep (Blum) or 12.8 deep (Sensys).
2. Fix the hinge with screws or Ø8 press-in dowels.
3. Fix the plate on the 37 line, using Ø5 system screws 32 apart.
4. Clip the hinge onto the plate.
5. Adjust: side ±2 for the gap, height ±2 with the cam, depth +3/−2 (B1) [M].

Tools: Ø35 hinge-boring bit, drilling template, Ø5 drill.

**Drawers:**
- Fix the runner on the 37 line plus b1 (H3), with Ø6×14 or Ø4×16 screws (H2) [M].
- Check that inner depth ≥ NL + 3 (B6, H2).
- Front fixing holes Ø10 × 12 deep (B6).
- Drawer-front adjustment in nobilia units: side ±1, height ±2, tilt −1/+3 (N1).

**Sliding doors [M] (K1, S1):**
1. Cut profiles square and deburr them. Do not glue the handles; tap them on with a rubber mallet.
2. Fix the tracks flush with the front edges using 3.5×16 screws. Put the first screw 50 from each end, then space them ≤200 (top track) or ≤400 (bottom track).
3. Wind the rollers down to their minimum before hanging.
4. Hang the inner leaf first: tilt it, insert the bottom guide, then hang it on the top rail.
5. Plumb the leaves with the roller screws, then set the soft-close.
6. Fit brushes: anti-dust brush 6.7×13 (glued) and bumper brush 4.8×4.

Anti-jump [G]: keep the top guides fully engaged in the top track, and fit stops in the bottom track.

Tools (K1): step drill Ø5/Ø3 with the collar at 12–13; step drill Ø2.5/Ø7 for countersinking; profile screws 30–40 from the ends, then every 400–500.

---

## 6. Polish terminology

**Hinges:**
- Concealed hinge: zawias puszkowy. Cup: puszka. Plate: prowadnik.
- Full / half overlay / inset: nakładany / półnakładany / wpuszczany.
- Soft-close: cichy domyk. Angle restriction: ogranicznik kąta.
- 3D adjustment: regulacja 3D. Gap: szczelina / fuga.

**Drawers:**
- Runner: prowadnica (kulkowa, rolkowa, pełnego wysuwu, push-to-open).
- Box: skrzynka szuflady. Side: bok. Bottom: dno. Back: tył. Front: front.
- Inner drawer: szuflada wewnętrzna. Spacer: listwa dystansowa.
- Railing: reling. Synchroniser: synchronizator.

**Interior:**
- Rail: drążek (owalny / okrągły). Support: wspornik (środkowy for the centre support).
- Lift: winda ubraniowa / pantograf. Pull-out rail: wieszak wysuwany.
- Trouser rack: spodniarka. Tie rack: krawaciarka. Shoe rack: półka na buty. Basket: kosz wysuwany.

**Sliding doors:**
- Leaf: skrzydło. Handle profile: rączka. Top/bottom rail: ramiak górny / dolny.
- Divider: profil łączący (szprosa). Infill: wypełnienie.
- Track: tor górny / dolny. Carriage: wózek. Guide: prowadnik.
- Soft-close: domykacz. Overlap: zakładka. Opening: światło otworu.
- Filler: blenda / listwa maskująca. Brush: szczotka przeciwkurzowa.

---

## 7. Recommended default hardware set for v1

**Hinges**
- **Premium:** Blum CLIP top BLUMOTION 110° (71B3550 / 3650 / 3750) on a 0 mm plate. On doors with internal drawers, use the 155° zero-protrusion 71B7550.
- **Budget:** GTV soft-close 110° with GTV's hinge-count table. I assumed the same geometry family as Blum (B = 3–7, 37/32 plate) [?]; check GTV's K/A tables.
- **Formulas:**
  - FA = X + B − H, with X = 11 / 1.5 / −7.
  - B: full overlay = KD − 12.5; half overlay = (KD − 3)/2 − 1.5; inset = 7 − r.
  - Plate line 37 (inset: 38.5 + T).
  - Fronts: KB − 3, or (KB − 6)/2 for a pair.
  - Hinges at 100 mm from the top and bottom, the rest evenly spaced; top-to-bottom distance > door width.
  - Hinge count from the height/weight table, with weight = area × 13 kg/m².
  - Door width ≤600.

**Drawers**
- **Premium:** TANDEMBOX antaro, height M or K. Base (LW − 75) × (NL − 24); back LW − 87 × 84 or 116; LT ≥ NL + 3; NL = the largest stock size ≤ LT − 3.
- **Budget:** GTV H45 ball-bearing slides. SKW = LW − 25.4; sides NL; front/back pieces SKW − 32; HDF ≈ SKW × NL; SKW ≤ NL.

**Sliding**
- **A: Laguna RAMA on GAMA.** hP = H − 128; bP = (S − 12)/2, (S − 2)/3, (S + 9)/4; R = bP − 29; LR = H − 47.
- **B: Sevroll Gemini 18.** d = (D − 3 + Z)/N with Z = 17(N − 1); h = H − 42 (−44 with soft-close); board hp = h − 2, dp = d − 7.
- **Both:** n = ceil(S/1000); track zone 80, plus 10–20 clearance before interior elements; partitions under the overlaps.

---

## 8. Open gaps (verify before production)

- Meaning of ArciTech EB.
- GTV Axis Pro base/back formulas.
- LEGRABOX back heights.
- Laguna 10 mm TWIN table (I could not read the infill-width table in the PDF).
- Formulas for Valcomp, Raumplus and the TopLine L door width.
- Sevroll Slim Line and ERGO.
- The Polish 3 mm practice, which has no manufacturer source.
- Hinge vertical positions, which come only from a distributor guide.
- Rail span and rail length.
- The GTV lift load conflict (9 vs 12 kg).

The cached PDFs, whose text can be extracted with PyMuPDF (`fitz`), were cached locally during the research session (not committed; re-download them from the URLs above) They include:
- `webfetch-1796386341562-d4mhnq.pdf` (Blum hinges)
- `webfetch-1796385951413-blhi35.pdf` (TANDEMBOX)
- `webfetch-1796386541576-kn6qfb.pdf` (Kallisto)
- `webfetch-1796386823795-20g5jg.pdf` (Sevroll)
- `webfetch-1796387202409-gy92zi.pdf` (ArciTech H78)

