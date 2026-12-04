# Słownik pojęć PL ↔ EN

Nazwy w UI i dokumentacji są polskie, identyfikatory w kodzie angielskie. Kolumna „Kod” podaje nazwę używaną
w kodzie (typ, rola, pole) albo skrót etykiety formatki.

## Korpus i formatki

| Polski | Angielski | Kod / etykieta |
|---|---|---|
| bryła, korpus | carcass, body | `Body`, `body` |
| nadstawka | top box (upper tier) | `tier`, etykieta `K2` |
| bok lewy / prawy | left / right side panel | `side:L` / `side:R`, `BL` / `BP` |
| wieniec górny / dolny | top / bottom panel | `top` / `bottom`, `WG` / `WD` |
| wieniec nakładany / wpuszczany | top/bottom on the sides / between the sides | `'over'` / `'between'` |
| przegroda | partition | `partition`, `PZ` |
| półka stała / ruchoma (przestawna) | fixed / adjustable shelf | `fixedShelf` / `adjShelf`, `PS` / `PR` |
| plecy, plecówka | back panel | `back`, `PL` |
| wpust (rowek) / felc (wręg) | groove / rebate | `Groove` |
| cokół (listwa frontowa / tylna) | plinth (front / rear strip) | `plinth`, `CK` / `CKT` |
| nóżka regulowana, klips cokołu | levelling leg, plinth clip | `LegSystem` |
| listwa dystansowa | spacer strip | `spacer`, `LD` |
| maskownica, blenda | filler / scribe panel, top fascia | `filler`, `MS` / `BLD` |
| trawers, listwa | stretcher, strip | `rail` (konstrukcyjny) |
| front, drzwi lewe / prawe | front, left / right door | `DL` / `DP` |
| front szuflady | drawer front | `FS` |
| szuflada: bok / tył / czoło / dno | drawer box: side / back / front piece / bottom | `SB` / `ST` / `SC` / `SD` |
| skrzydło (drzwi przesuwnych) | sliding-door leaf | `leaf`, `SK` |
| wypełnienie | infill / filling | `filling`, `WP` |
| formatka | cut part | `Panel`, `CutListRow` |
| rozkrój | cutting layout / nesting | `Nester` |
| formatyzacja (okrawanie arkusza) | sheet edge trim | `trim` |
| rzaz | saw kerf | `kerf` |
| arkusz płyty | board sheet | `sheet` |
| usłojenie, kierunek słojów | grain direction | `grain` |
| wymiar gotowy (brutto) / do cięcia (netto) | finished size / cut size | `l, w` / `cutL, cutW` |
| lico A / B | face A / B | `face: 'A' \| 'B'` |
| krawędź D1, D2 (wzdłuż długości) / S1, S2 (wzdłuż szerokości) | long edges / short edges | `'D1' \| 'D2' \| 'S1' \| 'S2'` |
| narożnik 0 (bazowy) | reference corner | `origin` |
| światło (otworu, korpusu) | clear opening / inner width | `S`, `LW` |
| strefa frontu (strefa torów) | front zone (track zone) | `frontZone`, `trackZone` |
| przekątna | diagonal | — |

## Materiały

| Polski | Angielski | Kod |
|---|---|---|
| płyta wiórowa laminowana (MFP) | melamine-faced chipboard (LDSP) | `kind: 'chipboard'` |
| płyta MDF / HDF (pilśniowa) | MDF / HDF fibreboard | `'mdf'` / `'hdf'` |
| sklejka | plywood | `'plywood'` |
| dekor | decor | `decor` |
| grubość nominalna / rzeczywista | nominal / actual thickness | `tNom` / `tAct` |
| obrzeże (ABS, PCV) | edge band | `EdgeBand` |
| okleiniarka, frez wstępny | edgebander, pre-milling | — |
| ugięcie, nośność, pełzanie | deflection, load capacity, creep | `shelfSag`, `k` |

## Złącza i wiercenia

| Polski | Angielski | Kod |
|---|---|---|
| konfirmat | confirmat screw | `ConnectorSystem` (`kind: 'confirmat'`), wpis `konfirmat-7x50` |
| złącze mimośrodowe (mimośród), trzpień | cam connector, cam bolt | `minifix15` |
| kołek meblowy | dowel | `dowel8x35` |
| kołek rozporowy | wall plug | — |
| podpórka (wspornik) półki | shelf support pin | `kind: 'shelfPin'` |
| System 32 (raster 32 mm, linia 37 mm) | 32 mm system | `ShelfPinSystem`, wpis `system-32-podporki-d5` |
| otwór na wylot / nieprzelotowy | through / blind hole | `depth: 'through'` |
| pogłębienie | counterbore / countersink | `cb` |
| wiertło stopniowe, Forstner | stepped drill, Forstner bit | `ToolId` |
| zaślepka | cover cap | `kind: 'cap'` |
| kątownik (mocowanie do ściany) | angle bracket (wall fixing) | `WallFixing`, `kind: 'bracket'` |

## Okucia

| Polski | Angielski | Kod |
|---|---|---|
| zawias puszkowy, puszka, prowadnik | concealed hinge, cup, mounting plate | `HingeSystem` |
| nakładany / półnakładany / wpuszczany | full overlay / half overlay / inset | `'full' \| 'half' \| 'inset'` |
| cichy domyk, domykacz | soft-close, damper | `softClose` |
| regulacja 3D | 3D adjustment | — |
| szczelina, fuga | gap, reveal | `gap` |
| prowadnica (kulkowa, pełnego wysuwu) | runner (ball-bearing, full extension) | `DrawerSystem` |
| szuflada wewnętrzna / zewnętrzna | internal / external drawer | `placement` |
| drążek (owalny / okrągły), wspornik (końcowy / środkowy) | hanging rail (oval / round), support (end / centre) | `RailSystem`, `kind: 'railProfile'` / `'railSupport'` |
| winda ubraniowa, pantograf | wardrobe lift | `lift` |
| spodniarka, krawaciarka | trouser rack, tie rack | `trouserRack` |
| półka na buty | shoe shelf | `shoeRack` |
| tor górny / dolny | top / bottom track | `kind: 'track'`, etykiety `TG` / `TD` |
| długości handlowe (torów, profili) | stock lengths | `stockLengths` |
| zestaw okuć skrzydła | sliding leaf kit | `kind: 'slidingKit'` |
| wózek, prowadnik (drzwi przesuwnych) | carriage, guide | — |
| zakładka (skrzydeł) | leaf overlap | `overlap` |
| profil, uchwyt (rączka), ramiak | profile, handle profile, top/bottom rail | `PRF` |
| szpros (profil łączący) | glazing bar / divider | — |
| szczotka przeciwkurzowa | anti-dust brush | — |

## Usługi i zamówienie

| Polski | Angielski | Kod |
|---|---|---|
| hurtownia, usługa rozkroju i oklejania | cutting & edge-banding service | `CuttingServiceProfile` |
| preset profilu hurtowni | cutting service preset | `CuttingServicePreset`, `presetId` |
| wiercenie puszek (pod zawiasy) | hinge-cup drilling | `services.cups` |
| zamówienie drzwi na wymiar | made-to-measure door order | ścieżka (a) |
| lista cięć profili i wypełnień | profile and infill cut list | ścieżka (b) |

## Katalog

| Polski | Angielski | Kod |
|---|---|---|
| katalog (wstrzykiwany do silnika) | catalog | `Catalog`, `build(project, catalog)` |
| pozycja katalogu | catalog entry | `CatalogMeta` (`id`, `name`, `maker`) |
| źródło (URL + opis) | source | `sources[]` |
| pozycja zweryfikowana / niezweryfikowana | verified / unverified entry | `verified: true` / `false` |
| uwagi dla użytkownika | remarks | `remarks` |
| wersja katalogu | catalog version | `CATALOG_VERSION`, `catalogVersion` w projekcie |
| pozycja okuć | hardware item | `HardwareItem` (`kind`) |
| jednostka (szt., mb, kpl.) | unit (piece, running metre, set) | `unit: 'szt' \| 'mb' \| 'kpl'` |
| opakowanie | pack size | `pack` |
| wkręt, gwóźdź | screw, nail | `kind: 'fastener'`, `fastener: 'screw' \| 'confirmat' \| 'nail'` |
| system drzwi przesuwnych, wzory producenta | sliding door system, manufacturer formulas | `SlidingDoorSystem`, `derive()` |

## Model projektu i edycja

| Polski | Angielski | Kod |
|---|---|---|
| mebel (w projekcie) | furniture unit | `FurnitureUnit`, kod `SZ1` / `RG1` / `KM1` / `RTV1` |
| poziom bryły (korpus główny, nadstawka) | tier | `Tier` |
| drzewo podziałów, podział, komórka | layout tree, split, cell | `LayoutNode`, `SplitNode`, `CellNode` |
| dzielnik (przegroda, półka, wirtualny) | divider | `Divider`, `partition` / `fixedShelf` / `adjShelf` / `virtual` |
| rozmiar stały / udział | fixed size / flex share | `{ mm }` / `{ flex }` |
| wyposażenie komórki (wkład) | cell insert | `Insert` |
| przegroda przypięta do zakładki | overlap anchor | `anchor: { to: 'slidingOverlap', index }` |
| klucz formatki | part key | `PartKey`, np. `n1/n2.n3/side:L` |
| nadpisanie formatki | part override | `PartOverride` |
| komenda edycji, odmowa | edit command, refusal | `EditCommand`, `EditRefusal` |
| plik projektu (koperta), migracja | project file (envelope), migration | `ProjectFile`, `migrate()` |
