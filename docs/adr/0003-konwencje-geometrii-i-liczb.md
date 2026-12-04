# ADR 0003: Konwencje geometrii, nazewnictwa krawędzi i zaokrąglania

## Context

Karty wierceń muszą być jednoznaczne dla osoby wiercącej ręcznie, a lista formatek zrozumiała dla każdej hurtowni.
Najczęstsze błędy przy montażu DIY to zła kolejność i odwrócone płyty (research 02, §8). Wymiary pochodzą ze wzorów
producentów liczonych na rzeczywistej grubości płyty (np. 18,0–18,6 mm dla „18 mm”).

## Decision

**Układ świata:** milimetry; osie jak w three.js (Y w górę); +X w prawo, +Z do przodu; początek bryły w lewym,
dolnym, tylnym narożniku jej obrysu (dla zabudowy wnękowej — przy tylnej ścianie wnęki).

**Rama formatki** (prawoskrętna): x od 0 do L **wzdłuż słojów** (pierwszy wymiar listy formatek), y od 0 do W,
z od 0 do T. **Lico A** przy z = T, lico B przy z = 0. Krawędzie: **D1** (y = 0) i D2 (y = W) wzdłuż długości,
**S1** (x = 0) i S2 (x = L) wzdłuż szerokości. **Narożnik 0** = S1 ∩ D1 na licu A.

**Tabela ról** (`src/core/engine/parts/roles.ts`) — jedyne miejsce ustalające dla roli kierunek słojów, krawędź D1
(widoczną/przednią) i lico A (obróbki główne). Przykłady: bok — słoje pionowo, D1 = przód, A = wnętrze; drzwi — D1 =
krawędź zawiasowa, A = strona wewnętrzna; półka — słoje poziomo, D1 = przód, A = spód. Ramy nigdy nie są lustrzane.

**Położenie** formatki = przesunięcie + permutacja osi ze znakiem (`Axis6`), bez obrotów zmiennoprzecinkowych.

**Obróbki** we współrzędnych formatki: `Hole {face, x, y, z, dia, depth | 'through', cb?, purpose, by}`,
`Groove {face, along, offset, width, depth}`. Karta wierceń zawsze podaje orientację: „krawędź D1 do siebie, S1 po
lewej, lico A do góry”. Eksport CNC (MPR) = obrót 0° lub 180° wokół osi z.

**Liczby:** mm jako `number` (double); dane wejściowe użytkownika w pełnych mm; geometria i wzory producentów na
grubości rzeczywistej `tAct` (nominalna `tNom` tylko w kolumnie „Gr” i przy doborze wariantu okucia).
Zaokrąglanie **jeden raz**, przy tworzeniu formatki: `q(v, step, mode)` z krokiem = dokładność profilu hurtowni
(domyślnie 1 mm); formatki wpasowywane (półki, przegrody, plecy) i fronty w dół — szczeliny nigdy nie spadają poniżej
minimum; wzory producentów wg producenta (domyślnie w dół); pozostałe do najbliższej. Rozmiary elastyczne (flex)
dzielone metodą największych reszt. Współrzędne otworów z dokładnością 0,1 mm (karty DIY pokazują 0,5 mm).
Tolerancje: równość 1e-6, styk 1,0 mm, przenikanie 0,05 mm.

## Consequences

- Rysunki, szablony 1:1 i eksport CNC wynikają z tej samej ramy — bez ręcznych przeliczeń.
- Zmiana `tAct` dekoru zmienia pasowania w całym meblu; to zamierzone (realne płyty mają odchyłki grubości).
- Każda nowa rola formatki wymaga wpisu w tabeli ról, inaczej testy niezmienników nie przejdą.
