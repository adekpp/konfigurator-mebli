# Wzorzec R1b — szafa wolnostojąca, 3 skrzydła przesuwne, plecy dzielone

Projekt: `fixtures/projects/R1b-szafa-przesuwna-3s.json`. Konwencje, oznaczenia źródeł i zasady liczenia:
[README](README.md). Materiały, konstrukcja, drzwi, sufit i hurtownia jak w [R1a](R1a.md). Wymiary w mm.

## 1. Dane wejściowe (różnice względem R1a)

| Parametr | Wartość |
|---|---|
| Wymiary W × H × D | 2400 × 2300 × 650 |
| Wnętrze | kolumna 1: drążek + półka stała (komórka górna 360) — długie ubrania; kolumna 2: 5 komórek `flex`, 4 półki ruchome; kolumna 3: 2 komórki `flex` z drążkami, półka stała między nimi |
| Przegrody | `PZ1` przypięta do zakładki 0, `PZ2` do zakładki 1 |

## 2. Korpus i światło

- Boki BL, BP: 2300 × 647, x ∈ [0, 18] i [2382, 2400].
- Wieńce: L = 2400 − 2 · 18 = 2364; WD y ∈ [100, 118], WG y ∈ [2282, 2300].
- Światło: S = 2364, H_s = 2164.
- Cokół: CK z ∈ [632, 650], CKT z ∈ [3, 21], obie 2364 × 100.

## 3. Drzwi przesuwne

| Wielkość | Wyliczenie | Wynik |
|---|---|---|
| N | max(2, ⌈2364 / 1000⌉) | 3 |
| Z | 17 · (3 − 1) | 34 |
| d | (2364 − 3 + 34) / 3 = 798,33 → w dół | 798 |
| h | 2164 − 42 | 2122 |
| Wypełnienie | (2122 − 2) × (798 − 7) | 2120 × 791 |
| Pokrycie | 3 · 798 − 34 = 2360; luz 2364 − 2360 = 4 | 2 z każdej strony |

| Skrzydło | x | Tor |
|---|---|---|
| SK1 | [20; 818] | tylny (kanał 0) |
| SK2 | [801; 1599] | przedni (kanał 1) |
| SK3 | [1582; 2380] | tylny (kanał 0) |

- Zakładka 0: x ∈ [801; 818], środek 809,5. Zakładka 1: x ∈ [1582; 1599], środek 1590,5.
- Masa skrzydła (tylko płyta): 2,120 · 0,791 · 11,7 = 19,6 kg ≤ 50 kg.
- Tory TG i TD: po 2364, odcinek handlowy 3000 (2350 < 2364).
- Wkręty torów: TG ⌈(2364 − 100) / 200⌉ + 1 = ⌈11,32⌉ + 1 = 13; TD ⌈2264 / 400⌉ + 1 = ⌈5,66⌉ + 1 = 7; razem 20.
- Profil uchwytu Fiona: 2 na skrzydło × 2122 → 6 odcinków z 6 sztang 2700 mm.
- Kątownik dolny MINI: 798 − 33 = 765 mm na skrzydło. Przy rzazie 4,4 mm z jednej sztangi 2350 mm otrzymujemy 3 × 765 mm, a po trzech cięciach zostaje 41,8 mm.

## 4. Wnętrze

- Przód wnętrza z = 555; głębokość użytkowa 552 (jak R1a).
- PZ1: środek 809,5 → x ∈ [800,5; 818,5]. PZ2: środek 1590,5 → x ∈ [1581,5; 1599,5]. Obie 2164 × 552.
- Kolumny (wagi `flex` 1 : 1 : 1 nie mają znaczenia — położenia wyznaczają przegrody przypięte):

| Kolumna | x | Światło |
|---|---|---|
| K1 | [18; 800,5] | 782,5 |
| K2 | [818,5; 1581,5] | 763 |
| K3 | [1599,5; 2382] | 782,5 |

**Kolumna 1** — jak w R1a, inna szerokość:

| Element | Położenie | Wymiar |
|---|---|---|
| Komórka z drążkiem | y ∈ [118, 1904] | 1786 |
| K1-PS1 | y ∈ [1904, 1922] | 782,5 → 782 × 552 |
| Drążek | oś y = 1863, z = 279 | 782,5 − 3 = 779,5 → 779 |

- Wolna wysokość pod drążkiem: 1848 − 118 = 1730.

**Kolumna 2** — 4 półki ruchome w tych samych wysokościach co w R1a ([419, 419, 418, 418, 418]):
K2-PR1 y ∈ [537, 555], PR2 [974, 992], PR3 [1410, 1428], PR4 [1846, 1864]; każda 763 − 2 = 761 × 550.
Podpórki 4 × 4 = 16.

**Kolumna 3** — 2 × `flex`, półka stała:

- Do podziału 2164 − 18 = 2146; 2146 / 2 = 1073 (bez reszty).

| Element | Położenie | Wymiar |
|---|---|---|
| Komórka dolna z drążkiem | y ∈ [118, 1191] | 1073 |
| K3-PS1 | y ∈ [1191, 1209] | 782 × 552 |
| Komórka górna z drążkiem | y ∈ [1209, 2282] | 1073 |
| Drążek dolny | oś y = 1191 − 41 = 1150 | 779 |
| Drążek górny | oś y = 2282 − 41 = 2241 (pod WG) | 779 |

- Wolna wysokość: pod drążkiem dolnym 1150 − 15 − 118 = 1017; pod górnym 2241 − 15 − 1209 = 1017.
  Obie tuż nad progiem 1000 — wzorzec sprawdza granicę reguły `rail.clearance`.
- Drążki: 3 × 779 (K1, K3 dolny, K3 górny); wsporniki końcowe 3 × 2 = 6; podpór środkowych brak (779 ≤ 1000).

## 5. Plecy — podział

- Całość: (2400 − 4) × (2300 − 100 − 4) = 2396 × 2196; 2396 > 2050 → podział.
- Środek pleców x = 1200; odległości osi przegród: |809,5 − 1200| = 390,5 i |1590,5 − 1200| = 390,5 —
  remis → przegroda o niższym indeksie, PZ1.
- PL1: x ∈ [2; 808,5] → 806,5 → 806 × 2196. PL2: x ∈ [810,5; 2398] → 1587,5 → 1587 × 2196.
  Oba kawałki są przybite do tylnej krawędzi PZ1 (po 8 mm z każdej strony osi).

## 6. Lista formatek

| Lp | Etykiety | Nazwa | Materiał | Gr | Gotowy L × W | D1 | D2 | S1 | S2 | Cięcie L × W | Ilość |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | SZ1-BL, SZ1-BP | Bok | płyta 18 biała | 18 | 2300 × 647 | 0,8 | – | 0,8 | – | 2299,2 × 646,2 | 2 |
| 2 | SZ1-WG, SZ1-WD | Wieniec | płyta 18 biała | 18 | 2364 × 647 | 0,8 | – | – | – | 2364 × 646,2 | 2 |
| 3 | SZ1-CK, SZ1-CKT | Listwa cokołu | płyta 18 biała | 18 | 2364 × 100 | – | – | – | – | 2364 × 100 | 2 |
| 4 | SZ1-PZ1, SZ1-PZ2 | Przegroda | płyta 18 biała | 18 | 2164 × 552 | 0,8 | – | – | – | 2164 × 551,2 | 2 |
| 5 | SZ1-K1-PS1, SZ1-K3-PS1 | Półka stała | płyta 18 biała | 18 | 782 × 552 | 0,8 | – | – | – | 782 × 551,2 | 2 |
| 6 | SZ1-K2-PR1…PR4 | Półka ruchoma | płyta 18 biała | 18 | 761 × 550 | 0,8 | – | – | – | 761 × 549,2 | 4 |
| 7 | SZ1-SK1-WP, SZ1-SK2-WP, SZ1-SK3-WP | Wypełnienie skrzydła | płyta 18 biała | 18 | 2120 × 791 | – | – | – | – | 2120 × 791 | 3 |
| 8 | SZ1-PL1 | Plecy | HDF 3 biały | 3 | 2196 × 806 | – | – | – | – | 2196 × 806 | 1 |
| 9 | SZ1-PL2 | Plecy | HDF 3 biały | 3 | 2196 × 1587 | – | – | – | – | 2196 × 1587 | 1 |

Uwagi do wierszy 1 i 7 jak w R1a.

**Podsumowanie materiałów** (wymiar gotowy):

| Materiał | Wyliczenie | Wynik |
|---|---|---|
| Płyta 18 | 2 976 200 + 3 059 016 + 472 800 + 2 389 056 + 863 328 + 1 674 200 + 5 030 760 mm² | 16,46536 m² |
| HDF 3 | 2196 · (806 + 1587) mm² | 5,255028 m² |
| ABS 22 × 0,8 | boki 2 · (2300 + 647) + wieńce 2 · 2364 + przegrody 2 · 2164 + PS 2 · 782 + PR 4 · 761 = 19 558 mm na 14 krawędziach; + 14 · 30 | 19,978 m |

## 7. Złącza i gwoździe

**Konfirmaty:**

| Styk | L | n | Złączy | Zaślepek |
|---|---|---|---|---|
| WG–BL, WG–BP | 647 | 4 | 8 | 8 (boki) |
| WD–BL, WD–BP | 647 | 4 | 8 | 8 (boki) |
| PZ1–WG, PZ2–WG | 552 | 4 | 8 | 8 (wierzch WG) |
| PZ1–WD, PZ2–WD | 552 | 4 | 8 | 0 (spód WD nad cokołem) |
| K1-PS1–BL, K1-PS1–PZ1 | 552 | 4 | 8 | 8 (bok; PZ1 od strony K2) |
| K3-PS1–PZ2, K3-PS1–BP | 552 | 4 | 8 | 8 (PZ2 od strony K2; bok) |
| CK–BL, CK–BP | 100 | 2 | 4 | 4 (boki) |
| CKT–BL, CKT–BP | 100 | 2 | 4 | 4 (boki) |
| **Razem** | | | **56** | **48** |

**Gwoździe pleców:**

| Linia | Styk | L | n |
|---|---|---|---|
| BL, BP | y ∈ [102, 2298] | 2196 | 2 × 23 = 46 |
| WG — PL1 | x ∈ [18; 808,5] | 790,5 | 9 |
| WG — PL2 | x ∈ [810,5; 2382] | 1571,5 | 17 |
| WD — PL1 | x ∈ [18; 808,5] | 790,5 | 9 |
| WD — PL2 | x ∈ [810,5; 2382] | 1571,5 | 17 |
| PZ1 — PL1 i PL2 | y ∈ [118, 2282], dwie linie | 2164 | 2 × 23 = 46 |
| PZ2 | y ∈ [118, 2282] | 2164 | 23 |
| **Razem** | | | **167** |

Zaokrąglenie szerokości PL1 i PL2 o 0,5 mm nie zmienia liczby gwoździ.

## 8. Lista okuć

| Pozycja katalogu | Ilość | Skąd |
|---|---|---|
| `wkret-konfirmat-7x50` | 56 szt. | § 7 |
| `zaslepka-konfirmatu-biala` | 48 szt. | § 7 |
| `podporka-polki-d5` | 16 szt. | 4 półki × 4 |
| `gwozdz-1.2x16` | 167 szt. | § 7 |
| `katownik-meblowy` | 2 szt. | `mocowanie-scienne-2-katowniki` |
| `rura-drazka-owalna-30x15` | 2,337 mb (3 × 779) | § 4 |
| `wspornik-drazka-koncowy-30x15` | 6 szt. | 3 drążki × 2 |
| `podpora-drazka-srodkowa-hettich-41` | 0 | drążki ≤ 1000 |
| `gemini-18-zestaw` | 3 kpl | 1 na skrzydło |
| `gemini-18-tor-gorny` | 1 × 2364 (odcinek 3000) | § 3 |
| `gemini-18-tor-dolny` | 1 × 2364 (odcinek 3000) | § 3 |
| `wkret-3.5x16` | 20 szt. | § 3 |
| `gemini-18-uchwyt-linia` | 6 × 2122 | § 3 |
| `gemini-18-katownik-mini` | 3 × 765 (1 sztanga 2350) | § 3 |

Poza listą — jak w R1a.

## 9. Oczekiwane diagnostyki

| Reguła | Poziom | Ile | Elementy |
|---|---|---|---|
| `shelf.sag` | ostrzeżenie | 6 | K1-PS1 i K3-PS1 (782), K2-PR1…PR4 (761) > 740,4 |
| `hanging.depth` | informacja | 3 | komórki z drążkiem: K1, K3 dolna, K3 górna — 552 < 580 (≥ 550) |
| `back.split` | informacja | 1 | plecy 2396 > 2050 → PL1 + PL2 na PZ1 |
| `catalog.unverified` | informacja | 11 | te same pozycje co w R1a |

Bez diagnostyki:

- `standUp`: 2415,1 ≤ 2500 (jak R1a).
- `rail.clearance`: 1730, 1017, 1017 ≥ 1000.
- `body.maxWidth`: 2364 ≤ 2780.
- Masa skrzydła: 19,6 ≤ 50 kg.
- Minimalna formatka: CK i CKT 2364 × 100 (na granicy 100).
