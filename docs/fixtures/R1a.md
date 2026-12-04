# Wzorzec R1a — szafa wolnostojąca, 2 skrzydła przesuwne

Projekt: `fixtures/projects/R1a-szafa-przesuwna-2s.json`. Konwencje, oznaczenia źródeł i zasady liczenia:
[README](README.md) — tutaj tylko ich zastosowanie. Wymiary w mm.

## 1. Dane wejściowe

| Parametr | Wartość |
|---|---|
| Wymiary W × H × D | 1600 × 2300 × 650 |
| Płyta korpusu, półek i wypełnień | `plyta-wiorowa-18-biala`: t = 18,0, arkusz 2800 × 2070, bez słojów, 11,7 kg/m² |
| Plecy | `hdf-3-bialy`, 3 mm, przybite |
| Obrzeże | `abs-22x0.8-bialy`, 0,8 mm |
| Konstrukcja | wieńce między bokami, cokół 100 (cofnięcie 0), konfirmat 7 × 50, mocowanie do ściany |
| Drzwi | `sevroll-gemini-18` z uchwytem Fiona w korpusie, liczba skrzydeł auto, bez domykaczy |
| Wnętrze | kolumna 1: drążek + półka stała (komórka górna 360); kolumna 2: 5 komórek `flex`, 4 półki ruchome |
| Przegroda | `PZ1` przypięta do zakładki 0 |
| Sufit | 2500 |
| Hurtownia | `hurtownia-ogolna` (dokładność 1 mm, naddatek obrzeża 30 mm) |

## 2. Korpus i światło

- Boki BL, BP: 2300 × 647 (D − 3), x ∈ [0, 18] i [1582, 1600].
- Wieńce: L = 1600 − 2 · 18 = 1564; WD y ∈ [100, 118], WG y ∈ [2282, 2300].
- Światło: S = 1564, H_s = 2300 − 100 − 2 · 18 = 2164.
- Cokół: CK z ∈ [632, 650], CKT z ∈ [3, 21], obie 1564 × 100.

## 3. Drzwi przesuwne

| Wielkość | Wyliczenie | Wynik |
|---|---|---|
| N | max(2, ⌈1564 / 1000⌉) | 2 |
| Z | 17 · (2 − 1) | 17 |
| d | (1564 − 3 + 17) / 2 = 789,0 | 789 |
| h | 2164 − 42 | 2122 |
| Wypełnienie | (2122 − 2) × (789 − 7) | 2120 × 782 |
| Pokrycie | 2 · 789 − 17 = 1561; luz 1564 − 1561 = 3 | 1,5 z każdej strony |

| Skrzydło | x | Tor |
|---|---|---|
| SK1 | [19,5; 808,5] | tylny (kanał 0) |
| SK2 | [791,5; 1580,5] | przedni (kanał 1) |

- Zakładka 0: x ∈ [791,5; 808,5], środek 800.
- Masa skrzydła (tylko płyta): 2,120 · 0,782 · 11,7 = 19,4 kg ≤ 50 kg.
- Tory TG i TD: po 1564, odcinek handlowy 1700.
- Wkręty torów: TG ⌈(1564 − 100) / 200⌉ + 1 = ⌈7,32⌉ + 1 = 9; TD ⌈1464 / 400⌉ + 1 = ⌈3,66⌉ + 1 = 5; razem 14.
- Profil uchwytu Fiona: 2 na skrzydło × 2122 → 4 odcinki z 4 sztang 2700 mm.
- Kątownik dolny MINI: 789 − 33 = 756 mm na skrzydło. Przy rzazie 4,4 mm z jednej sztangi 1700 mm otrzymujemy 2 × 756 mm, a po dwóch cięciach zostaje 179,2 mm.

## 4. Wnętrze

- Przód wnętrza: z = 650 − 80 − 15 = 555; głębokość użytkowa 555 − 3 = 552.
- PZ1: środek x = 800 → x ∈ [791, 809]; 2164 × 552, z ∈ [3, 555].
- Kolumna 1: x ∈ [18, 791], światło 773. Kolumna 2: x ∈ [809, 1582], światło 773.

**Kolumna 1** — podział y: [`flex`, 360], półka stała:

| Element | Położenie | Wymiar |
|---|---|---|
| Komórka z drążkiem | y ∈ [118, 1904] | 1786 |
| K1-PS1 | y ∈ [1904, 1922] | 773 × 552 |
| Komórka górna | y ∈ [1922, 2282] | 360 |
| Drążek | oś y = 1904 − 41 = 1863, z = (3 + 555) / 2 = 279 | 773 − 3 = 770 |

- Wolna wysokość pod drążkiem: spód drążka 1863 − 15 = 1848; 1848 − 118 = 1730.
- Wsporniki końcowe 2; podpora środkowa nie (770 ≤ 1000).

**Kolumna 2** — 5 × `flex`, 4 półki ruchome:

- Do podziału 2164 − 4 · 18 = 2092; 2092 / 5 = 418,4 → reszty po 0,4, brakujące 2 mm dostają komórki 1 i 2:
  [419, 419, 418, 418, 418].

| Półka | y | Wymiar |
|---|---|---|
| K2-PR1 | [537, 555] | 771 × 550 |
| K2-PR2 | [974, 992] | 771 × 550 |
| K2-PR3 | [1410, 1428] | 771 × 550 |
| K2-PR4 | [1846, 1864] | 771 × 550 |

- Półka ruchoma: 773 − 2 = 771; głębokość 555 − 5 = 550 (z ∈ [5, 555]). Podpórki 4 × 4 = 16.

## 5. Plecy

- (1600 − 4) × (2300 − 100 − 4) = 1596 × 2196; x ∈ [2, 1598], y ∈ [102, 2298].
- 1596 ≤ 2050 → bez podziału.

## 6. Lista formatek

Wymiar gotowy (z obrzeżem) i do cięcia; L = pierwszy wymiar. Płyta bez słojów. Obrzeże „0,8” = ABS 22 × 0,8.

| Lp | Etykiety | Nazwa | Materiał | Gr | Gotowy L × W | D1 | D2 | S1 | S2 | Cięcie L × W | Ilość |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | SZ1-BL, SZ1-BP | Bok | płyta 18 biała | 18 | 2300 × 647 | 0,8 | – | 0,8 | – | 2299,2 × 646,2 | 2 |
| 2 | SZ1-WG, SZ1-WD | Wieniec | płyta 18 biała | 18 | 1564 × 647 | 0,8 | – | – | – | 1564 × 646,2 | 2 |
| 3 | SZ1-CK, SZ1-CKT | Listwa cokołu | płyta 18 biała | 18 | 1564 × 100 | – | – | – | – | 1564 × 100 | 2 |
| 4 | SZ1-PZ1 | Przegroda | płyta 18 biała | 18 | 2164 × 552 | 0,8 | – | – | – | 2164 × 551,2 | 1 |
| 5 | SZ1-K1-PS1 | Półka stała | płyta 18 biała | 18 | 773 × 552 | 0,8 | – | – | – | 773 × 551,2 | 1 |
| 6 | SZ1-K2-PR1…PR4 | Półka ruchoma | płyta 18 biała | 18 | 771 × 550 | 0,8 | – | – | – | 771 × 549,2 | 4 |
| 7 | SZ1-SK1-WP, SZ1-SK2-WP | Wypełnienie skrzydła | płyta 18 biała | 18 | 2120 × 782 | – | – | – | – | 2120 × 782 | 2 |
| 8 | SZ1-PL | Plecy | HDF 3 biały | 3 | 2196 × 1596 | – | – | – | – | 2196 × 1596 | 1 |

- Wiersz 1: obrzeże górnej krawędzi to S1 lewego boku i S2 prawego (ADR 0003); po obrocie o 180° formatki są
  identyczne, więc wiersz jest jeden, z obrzeżami sprowadzonymi do D1 i S1.
- Wiersz 7: uwaga „wymiar krytyczny ±0,5” (wypełnienie wchodzi w profile).

**Podsumowanie materiałów** (wymiar gotowy):

| Materiał | Wyliczenie | Wynik |
|---|---|---|
| Płyta 18 | 2 976 200 + 2 023 816 + 312 800 + 1 194 528 + 426 696 + 1 696 200 + 3 315 680 mm² | 11,94592 m² |
| HDF 3 | 2196 · 1596 mm² | 3,504816 m² |
| ABS 22 × 0,8 | boki 2 · (2300 + 647) + wieńce 2 · 1564 + PZ1 2164 + PS1 773 + PR 4 · 771 = 15 043 mm na 12 krawędziach; + 12 · 30 | 15,403 m |

## 7. Złącza i gwoździe

**Konfirmaty** n = max(2, ⌈(L − 74) / 224⌉ + 1):

| Styk | L | n | Złączy | Zaślepek |
|---|---|---|---|---|
| WG–BL, WG–BP | 647 | 4 | 8 | 8 (boki) |
| WD–BL, WD–BP | 647 | 4 | 8 | 8 (boki) |
| PZ1–WG | 552 | 4 | 4 | 4 (wierzch WG) |
| PZ1–WD | 552 | 4 | 4 | 0 (spód WD nad cokołem) |
| K1-PS1–BL | 552 | 4 | 4 | 4 (bok) |
| K1-PS1–PZ1 | 552 | 4 | 4 | 4 (PZ1 od strony kolumny 2) |
| CK–BL, CK–BP | 100 | 2 | 4 | 4 (boki) |
| CKT–BL, CKT–BP | 100 | 2 | 4 | 4 (boki) |
| **Razem** | | | **40** | **36** |

**Gwoździe pleców** n = ⌈(L − 40) / 100⌉ + 1:

| Linia | Styk | L | n |
|---|---|---|---|
| BL | y ∈ [102, 2298] | 2196 | 23 |
| BP | y ∈ [102, 2298] | 2196 | 23 |
| WG | x ∈ [18, 1582] | 1564 | 17 |
| WD | x ∈ [18, 1582] | 1564 | 17 |
| PZ1 | y ∈ [118, 2282] | 2164 | 23 |
| **Razem** | | | **103** |

## 8. Lista okuć

| Pozycja katalogu | Ilość | Skąd |
|---|---|---|
| `wkret-konfirmat-7x50` | 40 szt. | § 7 |
| `zaslepka-konfirmatu-biala` | 36 szt. | § 7 |
| `podporka-polki-d5` | 16 szt. | 4 półki × 4 |
| `gwozdz-1.2x16` | 103 szt. | § 7 |
| `katownik-meblowy` | 2 szt. | `mocowanie-scienne-2-katowniki` |
| `rura-drazka-owalna-30x15` | 0,770 mb (1 × 770) | § 4 |
| `wspornik-drazka-koncowy-30x15` | 2 szt. | 1 drążek × 2 |
| `podpora-drazka-srodkowa-hettich-41` | 0 | drążek ≤ 1000 |
| `gemini-18-zestaw` | 2 kpl | 1 na skrzydło |
| `gemini-18-tor-gorny` | 1 × 1564 (odcinek 1700) | § 3 |
| `gemini-18-tor-dolny` | 1 × 1564 (odcinek 1700) | § 3 |
| `wkret-3.5x16` | 14 szt. | § 3 |
| `gemini-18-uchwyt-linia` | 4 × 2122 | § 3 |
| `gemini-18-katownik-mini` | 2 × 756 (1 sztanga 1700) | § 3 |

Poza listą (luki z README): wkręty wsporników drążka, wkręty kątowników mocujących mebel i kołki do ściany.

## 9. Oczekiwane diagnostyki

| Reguła | Poziom | Ile | Elementy |
|---|---|---|---|
| `shelf.sag` | ostrzeżenie | 5 | K1-PS1 (773), K2-PR1…PR4 (771) > 740,4 |
| `hanging.depth` | informacja | 1 | komórka z drążkiem w kolumnie 1: 552 < 580 (≥ 550) |
| `catalog.unverified` | informacja | 11 | `drazek-owalny-30x15`, `gemini-18-zestaw`, `gwozdz-1.2x16`, `hdf-3-bialy`, `hurtownia-ogolna`, `katownik-meblowy`, `konfirmat-7x50`, `mocowanie-scienne-2-katowniki`, `sevroll-gemini-18`, `system-32-podporki-d5`, `zaslepka-konfirmatu-biala` |

Ostrzeżenia `shelf.sag` są zamierzone: wzorzec sprawdza regułę na typowej szafie 1600 mm z dwiema kolumnami.

Bez diagnostyki:

- `standUp`: √(2300² + 650²) + 25 = 2390,1 + 25 = 2415,1 ≤ 2500.
- `rail.clearance`: 1730 ≥ 1000.
- `back.split`: 1596 ≤ 2050.
- `body.maxWidth`: 1564 ≤ 2780.
- Masa skrzydła: 19,4 ≤ 50 kg.
- Minimalna formatka: CK i CKT 1564 × 100 (dokładnie na granicy 100).
