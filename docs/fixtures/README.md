# Wzorce — ręczne wyliczenia

Wzorce R1a i R1b to szafy, które silnik musi wyliczyć dokładnie tak, jak opisano tutaj. Wyliczenia powstały ręcznie,
niezależnie od kodu, i są punktem odniesienia dla wyników złotych w `fixtures/golden/`.

| Wzorzec | Projekt | Ręczne wyliczenie |
|---|---|---|
| R1a — 1600 × 2300 × 650, 2 skrzydła, 2 kolumny | `fixtures/projects/R1a-szafa-przesuwna-2s.json` | [R1a.md](R1a.md) |
| R1b — 2400 × 2300 × 650, 3 skrzydła, 3 kolumny, plecy dzielone | `fixtures/projects/R1b-szafa-przesuwna-3s.json` | [R1b.md](R1b.md) |
| R2 — 1950 × 2400 × 650, dwie bryły z nadstawkami i szufladami | `fixtures/projects/R2-bryly-z-szufladami.json` | [R2.md](R2.md) |
| R3 — 1000 × 2200 × 600, dwa fronty uchylne, drążek i szuflady | `fixtures/projects/R3-szafa-uchylna.json` | [R3.md](R3.md) |
| R4 — zabudowa nierównej wnęki, trzy korpusy i wspólne drzwi | `fixtures/projects/R4-zabudowa-wnekowa.json` | [R4.md](R4.md) |
| R5 — regał 800 × 1800 × 350 | `fixtures/projects/R5-regal.json` | [R5](R5-R7.md#r5) |
| R6 — komoda 1000 × 800 × 450 | `fixtures/projects/R6-komoda.json` | [R6](R5-R7.md#r6) |
| R7 — szafka RTV 1800 × 450 × 400 | `fixtures/projects/R7-rtv.json` | [R7](R5-R7.md#r7) |
| M5 — szafa montowana pionowo przy suficie 2375 mm | `fixtures/projects/M5-montaz-pionowy.json` | [Plan i granice dostępu](montaz-pionowy.md) |

Warianty stalowych szuflad sprawdzamy na przykładzie światła 564 mm oraz prowadnic 500 mm.
Wymiary płyt, otwory, zakupy i kolejność montażu opisuje [wzorzec Blum TANDEMBOX antaro M/K](blum-tandembox-antaro.md).

Projekt drzwi z płytą, lustrem i łącznikiem zawiera [ręczne wyliczenie Laguna RAMA/GAMA](laguna-rama-gama.md).

Światła komór, zakres ruchu, udźwig pantografów i parking skrzydeł opisują [przykłady wyposażenia garderoby GTV](gtv-wyposazenie-garderoby.md).

Dla obu szaf sprawdzamy również kolejność łączenia paneli, zużycie okuć w poszczególnych krokach oraz kolejność
osadzania skrzydeł. [Ręczny wzorzec montażu](montaz-R1.md)

[Wariant R1a z plecami we wpuście](plecy-we-wpuscie.md) podaje wymiary HDF, rowków i położenie tylnej listwy cokołu.

[Ręczny przykład Häfele Minifix 15](minifix-15.md) podaje położenia puszek, trzpieni i kołków.

Katalog: wersja `2026.12.18` (`src/catalog/`). Każda zmiana katalogu, która zmienia wynik wzorca, wymaga poprawki
w tych dokumentach i ręcznej akceptacji wyników złotych.

## Oznaczenia źródeł

Oznaczenia są te same co w raportach `docs/research/`:

| Znak | Znaczenie |
|---|---|
| [M] | wartość producenta (karta techniczna, katalog) |
| [G] | praktyka rynkowa, poradnik, sklep |
| [D] | wyliczenie albo decyzja projektowa tego projektu |
| [!] | słabe źródło — parametr edytowalny |
| [?] | niepotwierdzone — pozycja katalogu `verified: false` z issue `needs-verification` |

Klucze źródeł: `02:[CEN3]` = klucz z listy źródeł w `docs/research/02-materialy-korpus-zlacza.md`,
`03:S1` = klucz z tabeli źródeł w `docs/research/03-okucia.md`. Adresy URL są w tych raportach i w polach `sources[]`
pozycji katalogu.

## Konwencje (wspólne dla R1a i R1b)

### Układ współrzędnych i liczby

- Świat w mm: +X w prawo, +Y w górę, +Z do przodu; początek w lewym-dolnym-tylnym narożniku szafy, z = 0 to tylne
  lico pleców (ADR 0003).
- Rama formatki: L = wymiar wzdłuż słojów (pierwszy wymiar listy), D1 = krawędź przednia, S1 przy x = 0 ramy
  (ADR 0003). Lewy bok: S1 u góry; prawy bok: S1 na dole.
- Geometria na grubości rzeczywistej `tAct` (tu 18,0 = nominalna). Zaokrąglanie raz, przy tworzeniu formatki:
  wymiary formatek wpasowanych, frontów i wzorów producenta w dół do 1 mm (dokładność profilu hurtowni);
  położenia (przegrody, skrzydła) nie są zaokrąglane (ADR 0003).
- Rozmiary `flex` dzielone metodą największych reszt; remis reszt → wyższa część dla niższego indeksu
  (`src/core/numeric/distribute.ts`).
- Dzieci podziału `y` liczone od dołu, `x` od lewej (`src/core/model/schema.ts`).

### Korpus

- Boki do podłogi (cokół między bokami), wieńce WG i WD między bokami: L = W − 2t [D] (02, „Carcass”).
- Plecy HDF 3 mm przybite do tylnych krawędzi, więc formatki korpusu mają głębokość D − 3 i leżą w z ∈ [3, D].
- Cokół 100 mm, cofnięcie 0 [M] 02:[NOB]: listwa frontowa CK lico w lico z przodem korpusu (z ∈ [D − 18, D])
  i listwa tylna CKT tuż przed plecami (z ∈ [3, 21]) [D]; obie L = W − 2t, wysokość 100.
- Wieniec dolny WD leży na cokole: y ∈ [100, 118]; wieniec górny WG: y ∈ [H − 18, H].
- Światło otworu drzwi: S = W − 2t, H_s = H − cokół − 2t (od wierzchu WD do spodu WG).
- Plecy przybite: (W − 4) × (H − cokół − 4), czyli 2 mm cofnięcia od każdej krawędzi zewnętrznej
  [!] 02:[CEN3]; plecy zakrywają y ∈ [102, H − 2] (cokół zostaje bez pleców). Szerokość > 2050 mm → podział
  na przegrodzie najbliższej środka (remis → przegroda o niższym indeksie), szczelina po 1 mm od osi przegrody
  w obie strony [D] 02:[HDF1] 02:[OSTH]. Wymiar części zaokrąglany w dół.

### Drzwi przesuwne Sevroll Gemini 18 z uchwytem Fiona

- Liczba skrzydeł N = max(2, ⌈S / 1000⌉) [G] 03:M1.
- Szerokość skrzydła d = (S − 3 + Z) / N, Z = 17 · (N − 1); wysokość h = H_s − 42 (bez domykaczy) [M] 03:S1.
- Wypełnienie z płyty 18 mm: (h − 2) × (d − 7) [M] 03:S1; bez obrzeża, bo krawędzie chowają się w profilach [?]
  (#43); w uwagach formatki „wymiar krytyczny ±0,5”.
- Skrzydła wyśrodkowane w świetle (luz S − (N · d − (N − 1) · 17) dzielony po równo na obie strony) [D];
  tory naprzemiennie, zaczynając od tylnego (kanał 0 = tylny) [D].
- Strefa torów 80 mm [?] (#43) + luz 15 mm [D] (03: „10–20 clearance”) → przód wnętrza z = D − 95.
- Tory górny TG i dolny TD na całą szerokość światła S [D]; odcinek handlowy = najkrótszy z
  1700 / 2350 / 3000 / 4050 / 6000 mm, który się mieści [M] 03:S1.
- Wkręty torów 3,5 × 16: pierwszy 50 mm od końca, dalej co ≤ 200 (TG) / ≤ 400 (TD)
  [G] 03 („Sliding doors”, K1, S1): n = ⌈(L − 100) / rozstaw⌉ + 1.
- Profil uchwytu Fiona: 2 profile na skrzydło (obie pionowe krawędzie), długość cięcia h i odcinek handlowy 2700 mm [M] 03:S1, s. 1–2.
- Kątownik dolny KD, jeden na skrzydło. Fiona używa MINI 11 × 17 mm o długości d − 33 mm, a Oaza K2 Decor
  o długości d − 48 mm. Oba są dostępne w odcinkach 1700, 2350 i 3000 mm. [Instrukcja Sevroll, s. 1–2](https://www.demos-trade.eu/product-file/download/55390).
- Zestaw okuć jezdnych skrzydła liczymy jako 1 komplet na skrzydło [?] (#43). Skład zestawu potwierdza dostawca.

### Wnętrze

- Przegrody przypięte do środków zakładek skrzydeł [G] 03 („Partitions go under the overlap centres”); przegroda
  przypięta wyznacza położenie, więc szerokości kolumn wynikają z położeń przegród, a nie z wag `flex`.
- Przegroda: wysokość H_s, głębokość = przód wnętrza − 3 (z ∈ [3, D − 95]).
- Półka stała: długość = światło kolumny (w dół do 1 mm), głębokość jak przegroda.
- Półka ruchoma: długość = światło − 2 [!], głębokość = przód wnętrza − 5 (2 mm luzu do pleców [!] 02,
  „Shelf setback”); cofnięcie od przodu wnętrza 0, bo strefa frontu ma już luz 15 mm [D]. Położenie z podziału
  `flex` (silnik nie przyciąga półek do siatki; robi to edytor).
- Podpórki: 4 na półkę ruchomą [M] (`shelfPins.pinsPerShelf`), rzędy otworów System 32 w głębokości: 37 mm od
  przodu wnętrza i 37 mm od lica pleców [G] 02:[W32]; ±3 otwory wokół każdej półki [G] 02 („Shelf pins”).
  Położenia otworów w pionie i kolizje sprawdzi wzorzec kart wierceń (M3), nie ten dokument.
- Drążek owalny montowany pionowo (15 szer. × 30 wys.): oś krótkiego drążka na samych końcówkach 41 mm pod półką lub wieńcem [G]. Podpora Hettich 9120560 pozostawia 41 mm od spodu stałej płyty do góry rury, czyli 56 mm do osi, w głębokości na środku między plecami a przodem wnętrza [G] 03:M1 03:M2. Długość =
  światło − 3, w dół do 1 mm [G ?] („−2…4” w 03); wsporniki końcowe 2 na drążek; podpory pośrednie równomiernie co najwyżej 1000 mm między osiami podparcia [G] 03:T1. Rozstaw i obciążenie należy potwierdzić dla zakupionej rury i zamocowań (#44).

### Obrzeża

- ABS 22 × 0,8 na krawędziach przednich (D1) boków, wieńców, przegród i półek oraz na górnej krawędzi boków;
  bez obrzeża: cokół, plecy, wypełnienia drzwi, krawędzie tylne i ukryte [G] 02:[OST1] 02:[NOB].
- Wymiar do cięcia = wymiar gotowy − grubość obrzeża na każdej oklejonej krawędzi (ADR 0004).
- Długość obrzeża: suma oklejonych krawędzi + naddatek 30 mm na każdą krawędź (`bandAllowance` profilu hurtowni [?]
  #58).
- Grupowanie: formatki o tej samej płycie, wymiarach, słojach i obrzeżach (po sprowadzeniu oklejonych krawędzi do D1
  i S1 — płyta ma ten sam dekor po obu stronach, a otwory DIY nie są usługą hurtowni) tworzą jeden wiersz.

### Złącza i mocowania

- Konfirmat 7 × 50 na każdym styku doczołowym: pierwszy 37 mm od obu końców, dalej co ≤ 224 mm, co najmniej 2
  [G] 02:[HETS] 02:[WUR], liczby zgodne z 02:[WW2]: n = max(2, ⌈(L − 74) / 224⌉ + 1), L = długość styku.
- Zaślepka na każdym łbie po stronie widocznej; łby od spodu wieńca dolnego (nad cokołem) bez zaślepek [D].
- Plecy: gwoździe 1,2 × 16, w linii wzdłuż każdego styku pleców z bokiem, wieńcem i tylną krawędzią przegrody;
  pierwszy 20 mm od końca linii, dalej co ≤ 100 mm [!] 02:[CEN3]: n = ⌈(L − 40) / 100⌉ + 1, L = długość styku.
- Mocowanie do ściany: 2 kątowniki u góry (`wallFixings.perUnit`) [G] 02:[IKEA1] 02:[CEN3]; kołki dobiera się do
  ściany i nie ma ich na liście.

### Diagnostyki

| Reguła | Poziom | Warunek | Źródło |
|---|---|---|---|
| `shelf.sag` | ostrzeżenie | długość półki > L_max = (0,032 · E · t³ / (p · k))^⅓ = 740,4 mm dla t = 18, E = 1600 N/mm², p = 0,5 kg/dm² · 9,81 = 0,0004905 N/mm², k = 1,5; półka stała liczona jak swobodnie podparta | [D] 02:[CAT1] 02:[SAG] 02:[PUR] |
| `hanging.depth` | informacja < 580, ostrzeżenie < 550 | głębokość od pleców do przodu wnętrza, raz na komórkę z drążkiem | [G] 03:M1 03:M2 |
| `rail.clearance` | ostrzeżenie | wolna wysokość pod drążkiem < 1000 | [G] 03:M1 |
| `back.split` | informacja | plecy szersze niż 2050 mm są dzielone | [D] 02:[HDF1] |
| `standUp` | ostrzeżenie | √(H² + D²) + 25 > wysokość sufitu | [D] 02:[IKEA1] |
| `body.maxWidth` | błąd | wieniec dłuższy niż długość arkusza − 2 × okrawanie (2780) | [D] |
| `catalog.unverified` | informacja | po jednej na każdą użytą pozycję katalogu `verified: false` | ADR 0005 |

Bez diagnostyki: rozstaw przegród (Gemini nie podaje limitu, a limit jest parametrem systemu drzwi), szerokość bryły
powyżej 1000 mm (szafy przesuwne są zwykle jedną szeroką bryłą) [D], mocowanie do ściany, gdy jest włączone.

## Luki (poza listą, dopóki nie ma źródła)

- Wkręty wsporników drążka — #44.
- Wkręty kątowników do korpusu — #57.
- Skład zestawu okuć jezdnych skrzydła Gemini — #43.
- Masa profili skrzydła (masa w dokumentach to tylko płyta wypełnienia).

## Wyniki złote — procedura

Oba rzuty SVG powstają z tego samego wyniku silnika co rysunek w aplikacji.
W rzucie R1a początki skrzydeł są na 19,5 i 791,5 mm. W R1b tylne skrzydła zaczynają się na 20 i 1582 mm,
a przednie na 801 mm. Rzut wnętrza R1b ma światła kolumn 782,5 / 763 / 782,5 mm i osie trzech drążków
na wysokościach 1863, 1150 i 2241 mm. Ręczne wyprowadzenia znajdują się w sekcjach 2–5 obu wzorców.
Porównanie położenia części i okuć sprawdza wynik dla opisanej wersji katalogu. Parametry systemu Gemini 18,
które wymagają potwierdzenia przed zamówieniem, śledzimy w [zgłoszeniu #43](https://github.com/adekpp/konfigurator-mebli/issues/43).

1. Test porównuje wynik z plikiem `fixtures/golden/<wzorzec>/<plik>` bajt po bajcie
   (`tests/golden/harness.ts`).
2. Przy różnicy albo braku wzorca test zapisuje `<plik>.actual` obok wzorca (git go ignoruje) i kończy się błędem.
   Harness nigdy nie zapisuje wzorca.
3. `pnpm golden:diff [wzorzec]` pokazuje różnice wszystkich plików `.actual`.
4. Zmianę akceptuje się ręcznie: porównanie z tym dokumentem (albo poprawka dokumentu, jeśli to on był błędny),
   przeniesienie `.actual` na miejsce wzorca, opis zmiany i jej przyczyny w PR.
