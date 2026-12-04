# Konfigurator mebli — plan wdrożenia

**W skrócie:**
- Aplikacja webowa (React 19.3 + TypeScript 7 + three.js), UI po polsku; działa lokalnie, bez serwera.
- Rdzeń to czysta funkcja `build(projekt, katalog)`. Z jednego modelu powstają: model 3D, lista formatek (wymiar gotowy
  i do cięcia, obrzeża D1/D2/S1/S2, słoje), lista okuć, obróbki każdej formatki, rozkrój, cena i plan montażu.
- Każda liczba w katalogu (płyty, złącza, zawiasy, szuflady, systemy drzwi) pochodzi z dokumentacji producenta lub
  praktyki rynkowej, ma źródło i flagę `verified`.
- Wynik dla użytkownika to paczka ZIP: pliki dla hurtowni, lista okuć, karty wierceń, szablony 1:1, DXF, instrukcja PDF
  w stylu IKEA i projekt JSON.
- Kolejność prac: najpierw pełny łańcuch dla **szafy wolnostojącej z drzwiami przesuwnymi** (M0–M4), potem szuflady,
  Laguna i nadstawki (M5), drzwi uchylne (M6), szafy wnękowe (M7), komody/RTV/regały (M8).
- Praca śledzona w prywatnym repo GitHub (Project, milestones, issues); agent scala PR-y po zielonej weryfikacji
  lokalnej `pnpm verify` (bez GitHub Actions — ADR 0007).

## Kontekst

Plan zatwierdzony 2026-12-04, przed startem prac (pusty katalog, bez gita). Cel: własny konfigurator mebli
oparty na realnych wymiarach, materiałach i okuciach dostępnych na rynku (PL/UE), który z konfiguracji
generuje: model 3D, dokładną listę formatek (płyty, fronty, obrzeża), listę okuć, mapę otworów
dla każdej formatki oraz pełną instrukcję montażu z listą potrzebnych narzędzi i materiałów.

## Decyzje podjęte z użytkownikiem

| Obszar | Decyzja |
|---|---|
| Tryb produkcji | **DIY**: formatki zamawiane w hurtowni (rozkrój + oklejanie, ew. wiercenie puszek), resztę otworów wierci się samodzielnie wg rysunków/szablonów, montaż własny |
| Typy mebli v1 | **szafy wolnostojące**, **szafy wnękowe**, **regały / komody / szafki RTV** (kuchnia poza v1) |
| Platforma | **aplikacja webowa (SPA)** uruchamiana lokalnie, później ewentualnie hosting statyczny |
| Repo i śledzenie | **prywatne repo GitHub** `adekpp/konfigurator-mebli` + GitHub Project + milestones + issues (skill `github-project-manager`) |
| Pierwszy mebel (wzorzec E2E) | **szafa wolnostojąca z drzwiami przesuwnymi** — na niej sprawdzamy cały łańcuch: model → formatki → okucia → wiercenia → instrukcja |
| PR-y | agent **merguje sam po zielonej weryfikacji** i własnym przeglądzie (od 2026-12-04 weryfikacja lokalna `pnpm verify` zamiast CI — ADR 0007); użytkownik ogląda efekt po każdym kamieniu milowym |
| Hurtownia | jeszcze nieznana → **eksport uniwersalny** (CSV + XLSX: wymiar gotowy i do cięcia, obrzeża D1/D2/S1/S2, słoje) + profil hurtowni (rzaz, okrawanie, min. wymiar) edytowalny |

Środowisko: Node 26.1, pnpm 10.0, git 2.46, gh 2.96 (zalogowany, scopes `repo`, `project`).

## Architektura — przegląd

```
Project (JSON, zod, schemaVersion)          build(project, catalog)  — czysta, deterministyczna
  units[] → bodies[] → tiers[] → LayoutNode ─────────────────────────▶ BuildResult
  fronts[] (uchylne / przesuwne)                                         panels[]  formatki: rama lokalna, obrzeża, obróbki
  construction, materials, overrides                                     hardware[] + linear[]  okucia, drążki, profile, tory
                                                                         diagnostics[]  reguły + poprawki (EditCommand)
UI ── EditCommand ──▶ core/edit (reducery, undo) ──▶ Project             cutList, bom, machining, nestingInput, price
3D / 2D / listy / PDF / ZIP  ◀── wszystko czyta te same płaskie tablice   assemblyPlan  kroki + wskazówki kamery
```

Zasada nadrzędna (jak `furniture-designer`): **model 3D, listy, rysunki i instrukcja czytają te same płaskie tablice**
— nie ma drugiego źródła prawdy. Rdzeń `src/core` jest czystym TypeScriptem (bez React/DOM/three), co wymuszają
referencje projektów TS (`tsconfig.pure.json` bez typów DOM) i reguły Biome `noRestrictedImports` (szczegóły niżej).

### Silnik (`src/core`) — kluczowe ustalenia

**Konwencje geometrii**
- Świat: mm, osie three.js (Y w górę), +X w prawo, +Z do przodu; początek bryły w lewym-dolnym-tylnym narożniku.
- Rama formatki: x wzdłuż **L = długość wzdłuż słojów** (pierwszy wymiar listy), y wzdłuż szerokości W, z = grubość;
  **lico A** przy z = T (obróbki główne/ukryte), lico B przy z = 0; krawędzie **D1** (y = 0, krawędź widoczna/przednia)
  i D2 wzdłuż L, **S1** (x = 0) i S2 wzdłuż W; **narożnik 0** = S1 ∩ D1 na licu A.
- Tabela ról (`engine/parts/roles.ts`) ustala dla każdej roli kierunek słojów, D1 i lico A (bok: słoje pionowo, D1 = przód,
  A = wnętrze; drzwi: D1 = krawędź zawiasowa, A = strona wewnętrzna; półka: A = spód …); ramy nigdy nie są lustrzane.
- Położenie = przesunięcie + permutacja osi ze znakiem (`Axis6`), bez rotacji zmiennoprzecinkowych.
- Obróbki we współrzędnych formatki: `Hole {face A|B|D1|D2|S1|S2, x, y, z, dia, depth|'through', cb?, purpose,
  by: 'service'|'diy'}`, `Groove {face, along, offset, width, depth}`. Karta wierceń zawsze mówi:
  „Krawędź D1 do siebie, S1 po lewej, lico A do góry”. Eksport CNC (MPR) = obrót 0°/180° wokół z.

**Model danych** (tylko wybory użytkownika, nic wyliczonego; schematy zod + łańcuch migracji)
- `Project {schemaVersion, catalogVersion, cuttingServiceId, priceListId?, room.ceilingH?, units[], nextId}`.
- `FurnitureUnit {code 'SZ1'|'RG1'|'KM1'|'RTV1', type: wardrobe|builtIn|shelving|chest|tvUnit, dims, niche?
  (3 pomiary szerokości i wysokości, pion ścian), construction (wieńce między/na bokach, plecy wpust/przybite/brak,
  cokół/nóżki/brak, złącze, polityka obrzeży, szczeliny frontów, mocowanie do ściany), materials, bodies[], fronts[],
  overrides (per PartKey)}`.
- `Body {width, tiers[]}` — korpus i opcjonalna nadstawka; każdy poziom ma `interior: LayoutNode`.
- **Układ wnętrza = drzewo podziałów gilotynowych**: `split {axis x|y, children, sizes (mm | flex), dividers
  (partition | fixedShelf | adjShelf | virtual)}` albo `cell {insert?}`. Każda przegroda lub półka przecina cały rodzic,
  więc formatki, złącza i kolejność montażu są jednoznaczne. Edytor pokazuje to jako siatkę z uchwytami;
  „scal komórki” przebudowuje drzewo albo odmawia z podaniem powodu.
- Półki ruchome to dzielniki (ograniczają przegródki z drążkiem/szufladami); jedna komórka = jeden wkład:
  `rail | drawers (internal|external, system, NL) | trouserRack | lift | shoeRack`.
- Fronty: `hinged {covers, leaves 1|2, hingeSide, overlay|inset, hingeSystem}` — nakładanie każdej krawędzi
  wyliczane z sąsiedztwa (sąsiad z frontem → półnakładany do osi przegrody); `sliding {system, leafCount|auto,
  mount: inCarcass|niche, leaves[].fillings[] (płyta/lustro/szkło), softClose}`.

**Katalog** — wzory jako TypeScript, dane (dekory, ceny) jako JSON walidowany zod; każdy wpis ma
`{maker, verified, sources[{url}]}`. Interfejsy: `Board` (tNom/tAct, arkusz, słoje, E, kg/m²), `EdgeBand`,
`ConnectorSystem` (konfirmat 7×50, Minifix 15), `HingeSystem` (Blum CLIP top 110°, GTV 110°), `DrawerSystem`
(GTV H45, Blum TANDEMBOX antaro), `SlidingDoorSystem` (Sevroll Gemini 18, Laguna RAMA/GAMA, Komandor Kallisto 29),
`RailSystem`, `ShelfPinSystem`, `LegSystem`, `CuttingServiceProfile` (arkusz, okrawanie, rzaz, min. formatka,
dokładność, usługi, ceny, format eksportu). Nowy producent = jeden plik implementujący interfejs + testy z jego PDF.

**Potok `build()`** (deterministyczny, memoizowany per bryła):
1. `normalize` — migracja i walidacja, scalanie domyślnych (typ ← profil hurtowni ← użytkownik), wnęka → wymiary,
   strefa frontu (przy przesuwnych strefa torów + 10–20 mm).
2. `layout/solve` — prostokąty brył, poziomów, cokołu i komórek; rozmiary flex dzielone wagami.
3. `parts` — boki, wieńce, przegrody, półki, plecy (+10 mm we wpuście, −4 mm przybite, podział > 2050 mm), cokół,
   fronty (szczeliny), maskownice.
4. `joints` — złącza z topologii (doczołowe, wpust, gwoździe, podpórki, skręcenie brył, zawias, prowadnica, ściana);
   kontrola geometryczna, że każdy styk ma złącze; ekspozycja krawędzi → obrzeża wg polityki.
5. `hardware/connectors` — konfirmat tam, gdzie zewnętrzne lico jest dostępne i nie jest licem pokazowym, w przeciwnym
   razie automatycznie Minifix + kołki (np. bok przy ścianie we wnęce); zaślepki na widocznych łbach; mijanie się
   złączy z obu stron jednej płyty.
6. `hardware/*` — podpórki (System 32: ±3 otwory wokół półki), szuflady (`system.derive` + listwy dystansowe),
   drążki (długość = światło − 2…4, wsporniki + podpora środkowa), zawiasy (waga × 1,1 → liczba; pozycje 100 mm od
   krańców; omijanie półek przesunięciem ±20/±32/±40; dobór ramienia i podkładki tak, by B ≈ B usługi hurtowni,
   reszta mieści się w regulacji ±2 mm), drzwi przesuwne, nóżki, kątowniki ścienne.
7. `machining` — szablony otworów → ramy formatek; scalanie identycznych; oznaczenie „hurtownia / samodzielnie”.
8. `ids` — klucze, etykiety, grupowanie identycznych formatek.
9. `validation` — rejestr reguł (poniżej).
10. `outputs` + `assembly`.

**Walidacja** — jedna reguła = jeden plik; `Diagnostic {ruleId, severity error|warning|info, key + params (komunikaty
PL w `i18n/pl.ts`), targets, fixes: EditCommand[]}`. Poprawka to ta sama komenda co edycja w UI (jedno kliknięcie,
cofanie działa). Błąd blokuje eksport, chyba że użytkownik go świadomie zaakceptuje. Reguły v1: ugięcie półki,
rozmiar/waga drzwi i rozstaw zawiasów, limity skrzydeł przesuwnych (szer., wys., ≤ 50 kg), rozstaw przegród
(**limit z danych systemu drzwi**, np. 650 mm przy skrzydle > 35 kg), stawianie szafy (√(H² + D²) + 25 ≤ sufit;
podpowiedź „obniż do H_max = √((C − 25)² − D²)” albo montaż na stojąco: H + 10 mm + część systemu nad korpusem),
dopasowanie do wnęki, szuflady vs zawiasy i strefa torów, przegrody pod zakładkami, min. formatka i mieszczenie
w arkuszu (ze słojami i okrawaniem; wieniec ≤ długość arkusza − 2 × okrawanie), kolizje otworów (≥ 2 mm między
ściankami, odległość od krawędzi, ≥ 4 mm materiału pod otworem nieprzelotowym), min. 2 złącza na styk, wysokość pod
drążkiem (1500 / 1000), głębokość pod wieszaki liczona od pleców do strefy frontu (**ostrzeżenie < 550 mm,
informacja < 580 mm**), podział pleców, mocowanie do ściany, niezweryfikowane pozycje katalogu (info).

**Uzupełnienia dla szafy przesuwnej (pierwszy przebieg):** kolejność rozwiązywania układu: panele korpusu → światło
S × H (między bokami; od górnego lica wieńca dolnego do spodu wieńca górnego) → `SlidingDoorSystem.derive` (zależy
tylko od światła, więc nie ma zależności cyklicznej) → podział wnętrza. Przegrody mogą mieć `anchor:
{to: 'slidingOverlap', index}` — preset tworzy N − 1 przegród przypiętych do środków zakładek; gdy zmieni się
automatyczna liczba skrzydeł, diagnostyka proponuje poprawkę `syncPartitionsToLeaves`. `SlidingDoorSystem` zwraca
też zakres x i tor każdego skrzydła, środki zakładek oraz dane: `frontClearance`, `aboveCarcass`, `leafT`,
`channels(n)`, `maxFillingsPerLeaf`, `fillingEdges`, `trackScrews {endOffset, pitchTop, pitchBottom}`, `trackStock[]`.
Cokół = listwa frontowa CK + listwa tylna CKT. Profil hurtowni (`cuttingService`) jest edytowalną kopią presetu
zapisaną w projekcie (zmiana przelicza tylko walidację i rozkrój, a zmiana dokładności także zaokrąglenia).
Etykiety dodatkowe: SK (skrzydło), WP (wypełnienie, np. `SZ1-SK2-WP`), TG/TD (tor górny/dolny), PRF (profil), CK/CKT.
Eksporter CSV jest czysty: datę eksportu przekazuje wywołujący (rdzeń nigdy nie woła `Date.now()`); nagłówek pliku
opisuje konwencje (wymiar gotowy z obrzeżem, Długość = wzdłuż słojów, D1 = krawędź przednia, cięcie = gotowy −
obrzeża, tolerancja), stopka podaje m² na materiał, mb obrzeży na kod i szacunek arkuszy.

**Wyniki** — `CutListRow {lp, labels, name, unit, boardId, tNom, l, w, qty, grain, D1, D2, S1, S2, cutL, cutW,
serviceOps, notes}` (cięcie = gotowy − grubości obrzeży); eksportery (uniwersalny CSV/XLSX, później meble.pl,
Forpłyt, eRozrys, OpenCutList) tylko mapują wiersze. Lista frontów (z pozycjami puszek dla hurtowni; przy drzwiach
przesuwnych **zamówienie na wymiar** + **lista cięć profili, wypełnień i torów**). BOM: agregacja, zaokrąglenie do
opakowań, obrzeża w mb z naddatkiem, profile i tory dopasowane do długości handlowych. Rozkrój: `Nester`
(gilotyna, first-fit-decreasing, rzaz, okrawanie, blokada słojów; wymienny na WASM w workerze). Cena: płyta / cięcie /
oklejanie / usługi / okucia.

**Planer montażu** (oddzielony od prezentera obrazów): generatory emitują fakty (`premount`, `join`, `subassembly`,
`install`, `adjust`, `finish`), planer układa je w fazy P0–P11: inwentarz → wiercenia DIY (pogrupowane wg przyrządu)
→ podzespoły (skrzynki szuflad, skrzydła) → okucia na płasko → korpus (szablon „na leżąco”: lewy bok na dole,
przegrody od lewej, półki stałe od dołu, plecy we wpust przed zamknięciem) → plecy przybite (przekątne) → cokół,
postawienie (2 osoby), poziomowanie → łączenie brył, ściana → wnętrze → fronty (przy przesuwnych: tory, najpierw
skrzydło wewnętrzne) → regulacja → zaślepki. `AssemblyStep {phase, action, parts (new/context), hardware+qty, tools,
warnings (2 osoby, orientacja, przekątne, ściana), camera {pose, view, focus, explode}, repeat ×n, dependsOn}`.
Szablon „na stojąco”, gdy test sufitu nie przechodzi.

**Identyfikatory i etykiety** — `PartKey` = ścieżka stabilnych ID + rola (np. `u3/b1.t1/side:L`), przetrwa zmianę
wymiarów i materiałów; etykiety liczone przy każdym budowaniu (`SZ1-BL`, `SZ1-K2-PS3`; skróty BL/BP, WG/WD, PZ,
PS/PR, PL, CK, MS/BLD, LD, DL/DP, FS, SB/ST/SC/SD, SK/WP) i zamrażane w momencie eksportu.
Grupowanie: identyczne cięcie (płyta, grubość, wymiary, słoje, obrzeża, obróbki hurtowni) → jeden wiersz z ilością.

**Liczby** — mm jako double; wejście użytkownika w pełnych mm; geometria i wzory producentów na **grubości
rzeczywistej**, grubość nominalna tylko w kolumnie „Gr”; zaokrąglanie **raz**, przy tworzeniu formatki
(krok = dokładność profilu hurtowni, domyślnie 1 mm; formatki wpasowywane i fronty w dół, więc szczeliny nigdy nie
spadają poniżej minimum); rozmiary flex metodą największych reszt; otwory 0,1 mm (karty DIY pokazują 0,5 mm).

### Stos technologiczny (wersje sprawdzone w rejestrze npm 2026-12-04)

| Obszar | Wybór | Uzasadnienie |
|---|---|---|
| Build | Vite 8.4 + @vitejs/plugin-react 6.3; pnpm (pin `packageManager` w gałęzi 10.x); Node 26 | alias `@ → src` (bez `baseUrl` — TS 7 go odrzuca) |
| Język | **TypeScript 7.0** (natywny kompilator): `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly` | `tsc -b` tylko sprawdza typy |
| UI | **React 19.3 (pin `~19.3`)**, Tailwind 4.3 + shadcn/ui (Radix), lucide-react | R3F 9.8.2 wymaga `react >=19 <19.4` (sprawdzone) |
| 3D | three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7 (WebGLRenderer) | stabilne zrzuty ekranu w testach |
| Stan | zustand 5.1 + immer + zundo (undo/redo tylko dla `project`, 200 kroków) | zundo jest małe; awaryjnie własna historia ~60 linii |
| Schematy | zod 4.6 | projekt, katalog, profile hurtowni, plik zapisu + migracje |
| PDF | **pdfmake 0.3** | tabele z powtarzanym nagłówkiem, wektorowe SVG, czcionka Roboto z polskimi znakami, działa w workerze i w Node (testowalne); skala 1:1: mm·72/25,4 pt |
| XLSX / CSV / ZIP | write-excel-file 4.1 / własny writer CSV (BOM, `;`, CRLF, przecinek dziesiętny, ochrona przed formułami `= + - @`) / fflate 0.8 | SheetJS CE z npm ma znane CVE, exceljs bez wydań od 2023 |
| DXF | @tarikjabiri/dxf 2.10 | warstwy, okręgi, wymiary, bez zależności |
| Rozkrój | rdzeń TS z `Nagatani/wood-cutting-optimizer` (MIT) skopiowany do `src/nesting/vendor/` za interfejsem `Nester` + własne testy własności; awaryjnie własna heurystyka gilotynowa | rzaz, okrawanie, blokada słojów, sekwencja cięć, **optymalizacja 1D profili i torów**; repo młode → izolacja |
| Zapis | idb-keyval (IndexedDB, autosave 1 s), plik JSON z kopertą `{format, schemaVersion, catalogVersion, appVersion}` i migracjami, link `#p=v1.…` (CompressionStream deflate-raw + base64url) | bez serwera, działa na każdym hostingu statycznym |
| Workery | comlink | rozkrój i eksport (pdfmake, XLSX, DXF, ZIP) poza głównym wątkiem |
| Testy | Vitest 5.1 (+ tryb przeglądarkowy dla edytora 2D), fast-check 4.11, Playwright 1.65 (E2E + zrzuty), pdfjs-dist (tylko testy) | |
| Lint/format | **Biome 2.6** | typescript-eslint 8.74 wspiera tylko TS < 6.1 (sprawdzone w npm) |

**Licencje i zasoby:** nie kopiujemy kodu ani danych z OpenCutList (GPL) i repozytoriów bez licencji; z kodu MIT
(`furniture-designer`, `wood-cutting-optimizer`) korzystamy z atrybucją w `THIRD_PARTY_NOTICES.md`; tekstury CC0
(ambientCG, Poly Haven) barwione per dekor zamiast zdjęć dekorów producentów; własne symbole okuć; żadnych zasobów z CDN
(oświetlenie `RoomEnvironment`, czcionki lokalnie); `pnpm licenses:check` blokuje licencje GPL/AGPL/SSPL i nieznane.

### Aplikacja (UI, 3D, rysunki, eksport, instrukcja)

- **Układ ekranu (PL):** górny pasek (nazwa, autosave, cofnij/ponów, Udostępnij, Eksport) · lewy pasek kroków, który
  prowadzi, ale nie blokuje (odznaki ✓/⚠/⛔): *1 Wymiary i korpus · 2 Wnętrze · 3 Drzwi przesuwne · 4 Materiały ·
  5 Okucia · 6 Podsumowanie · 7 Eksport* (później *0 Wnęka* i *Fronty*) · środek: tryby **3D | Przód | Wnętrze | Drzwi |
  Formatka** + przełączniki (drzwi otwarte, rozłożenie, otwory, obrzeża, wymiary, ubrania) i presety kamer ·
  prawy inspektor kontekstowy · dolny pasek: ⛔/⚠/ℹ, liczba arkuszy i wykorzystanie, cena.
  Start: krótki kreator *Typ → Wymiary → Układ startowy (preset)*, potem swobodna edycja.
- **Edytor wnętrza (2D SVG, wspólne zaznaczenie z 3D):** podziel pionowo/poziomo, scal, przeciągnij dzielnik (na żywo
  światła), zawartość komórki (pusta, półki ×n, drążek, szuflady wewn. ×n, półka na buty, spodniarka, winda).
  Przyciąganie: otwory System 32 → półki sąsiedniej kolumny → wysokości ergonomiczne (drążek 1700/1200/1000) →
  równy podział → pełne mm; Alt wyłącza, strzałki ±1 mm, Shift ±32 mm; dwuklik = pole liczby (przecinek i wyrażenia
  typu `2400-2*18`). Półka powyżej L_max robi się czerwona; strefy zakładek skrzydeł zakreskowane, przegrody
  przyciągane do środków zakładek; przy szufladach widać utraconą głębokość i regułę „szerokość ≤ światło skrzydła”.
- **Edytor drzwi przesuwnych:** system, liczba skrzydeł (auto `ceil(S/1000)`, min. 2), tory, profil uchwytu
  (zmienia zakładkę); wypełnienia per skrzydło (podział kliknięciem, szprosy przeciągane z przyciąganiem do półek i do
  podziałów innych skrzydeł; płyta / lustro / grafit / lacobel); kontrola szerokości, wymiarów wypełnień i wagi;
  informacja o folii bezpiecznej na lustrach; w 3D kliknięcie przesuwa skrzydło po torze.
- **Materiały:** próbki wg roli (korpus, wypełnienia, plecy, półki), filtry (producent, typ, grubość, dostępne
  obrzeże), szukanie po kodzie dekoru, nadpisanie per formatka i przełącznik słojów w inspektorze.
- **Ostrzeżenia:** najechanie podświetla elementy, „Pokaż” przybliża, „Napraw” = jedna cofalna komenda,
  „Ignoruj” zapisuje świadomą akceptację. **Cena:** płyty / obrzeża / usługi / okucia / drzwi przesuwne,
  netto i brutto; cennik edytowalny w profilu hurtowni.
- **Centrum eksportu** (paczka jak w Meble BIS; nazwy plików ASCII):
  ```
  00_PRZECZYTAJ_MNIE.txt   co komu zanieść, drukuj w 100%, pozycje niezweryfikowane
  01_hurtownia_plyt/       formatki.xlsx (arkusz per materiał+grubość), formatki_<dekor>_<gr>.csv, rozkroj_podglad.pdf, etykiety.pdf
  02_drzwi_przesuwne/      a_zamowienie_na_wymiar.pdf+.csv, b_profile_tory_wypelnienia.xlsx (rozkrój 1D)
  03_szklarz/              lustra.csv
  04_okucia/               lista_okuc.xlsx+.csv (kody, ilości, zamienniki, flaga weryfikacji)
  05_wiercenie/            karty_wiercen.pdf, szablony_1do1.pdf, dxf/<ID>.dxf
  06_montaz/               instrukcja_montazu.pdf
  07_projekt/              projekt.json, podglad.png
  ```
  Uniwersalna lista formatek: `Lp; ID; Nazwa; Moduł; Materiał; Gr; Długość gotowa; Szerokość gotowa; Długość cięcia;
  Szerokość cięcia; Ilość; Słoje; D1; D2; S1; S2; Legenda; Obróbki; Uwagi`; profil hurtowni (arkusz, rzaz, okrawanie,
  min. formatka, notacja obrzeży D1–S2 / PRO100 / Forpłyt / eRozrys, jednostki).
- **Widok 3D:** `Design → buildSceneModel()` (czyste dane w `render/scene`) → imperatywny `FurnitureBuilder`
  (przebudowuje tylko zmienione części, cache geometrii i materiałów) → R3F `<primitive>`; skala sceny 0,001.
  Osobne materiały krawędzi (obrzeże vs surowa płyta), tekstury CC0 barwione per dekor, lustro z `RoomEnvironment`,
  profile aluminiowe. Najechanie, zaznaczenie z obrysem, otwieranie drzwi, przesuwanie skrzydeł, wysuwanie szuflad,
  suwak rozłożenia, otwory jako instancjonowane znaczniki per średnica, `frameloop="demand"`. Ten sam builder
  renderuje obrazy do instrukcji, więc aplikacja i PDF wyglądają tak samo.
- **Rysunki 2D (`src/drawings`, czyste):** wspólny format rysunku (linie, okręgi, teksty, wymiary, odnośniki,
  kreskowanie, warstwy) → SVG (UI i pdfmake) i DXF (warstwy np. `DRILL_V_D5_Z12`, `GROOVE_W4_Z6`). Rzuty, schematy
  rozkroju i **karta wierceń dla każdej formatki**: obrys, ID, materiał, wymiar gotowy, strzałka słojów, obrzeża
  pogrubione z oznaczeniem D1–S2, narożnik (0,0) i „widok od strony A”, otwory strony B przerywane („odwróć płytę”),
  widoki krawędzi, wymiary od narożnika, zwinięte rzędy System 32 („12× co 32”), tabela otworów
  (nr, Ø, głębokość / na wylot, X, Y, strona, cel, narzędzie).
- **Szablony wiercenia 1:1:** narożne (konfirmaty/mimośrody), listwowe (System 32, prowadnice), zawiasowe; identyczne
  wzory drukowane raz („użyj dla B1, B2, P1”); kafelki A4 z zakładką 10 mm, krzyżyki pasowania, krawędź bazowa
  („przyłóż do krawędzi D1”), punkt do napunktowania, **kwadrat kalibracyjny 50×50 mm i linijka 100 mm** na każdej stronie.
- **Instrukcja montażu:** offscreen renderer (2000×1500) w stylu kreskowym: nowe elementy podświetlone i odsunięte
  w kierunku montażu, poprzednie wyszarzone; nakładki wektorowe SVG (odnośniki, ilości, strzałki, orientacja: krawędź
  z obrzeżem, strona z otworami). PDF A4: okładka (render, wymiary, narzędzia, ikony „2 osoby” i „ściana”) →
  bezpieczeństwo i miejsce pracy → inwentarz (miniatury z etykietami, okucia narysowane w skali 1:1) → kroki
  (1–2 na stronę, „Potrzebujesz”, narzędzia, ostrzeżenia, np. „sprawdź przekątne”) → mocowanie do ściany i regulacja.
  Własne piktogramy (nie IKEA).
- **Wątki i stan:** silnik synchronicznie w głównym wątku (cel < 5 ms dla R1b, `vitest bench`), rozkrój i eksport
  w workerach (rozkrój 300 ms po ostatniej zmianie), obrazy kroków w głównym wątku z paskiem postępu. Store:
  `project` (cofalny), `ui`, `transient` (podgląd przeciągania poza historią, zatwierdzany raz po puszczeniu),
  `design` (wyliczany). Autosave do IndexedDB 1 s po zmianie + `navigator.storage.persist()`; link udostępniania
  otwiera kopię jako nowy projekt.

### Struktura repozytorium i granice zależności

```
docs/               PROJECT_STATE.md  research/  adr/  glossary.md  fixtures/ (ręczne wyliczenia wzorców)
fixtures/           projects/R1a-szafa-przesuwna-2s.json, R1b-… ·  golden/R1a/… (zatwierdzone wyniki)
public/             fonts/  textures/ (CC0)
scripts/            check-licenses.ts  check-bundle-size.ts  verify.ts  gen-font-metrics.ts
e2e/                specs/  __screenshots__/
src/core/           model/ edit/ geometry/ numeric/ formulas/ engine/ validation/ outputs/ assembly/ testing/
src/catalog/        płyty, obrzeża, okucia (verified + źródła), systemy drzwi, profile hurtowni, cenniki
src/nesting/        interfejs Nester, adaptery, vendor/wood-cutting-optimizer/
src/i18n/           pl.ts (komunikaty, liczba mnoga Intl.PluralRules, formatowanie długości)
src/drawings/       ir/ svg/ dxf/ dims/ sheets/ templates/ symbols/ metrics/
src/render/         scene/ (czyste) · three/ (builder, cache, otwory, StepRenderer)
src/export/         csv/ xlsx/ pdf/ zip/ readme/ package.ts
src/workers/        export.worker.ts  nesting.worker.ts
src/persistence/    IndexedDB, koperta pliku + migracje, kodek linku
src/state/          store, slices, commands/, selectors
src/ui/             shell, steps/, inspector/, viewport3d/, viewport2d/, warnings/, price/, export-center/, components/ui/
```

Kierunek importów: `core` → nic; `catalog`, `nesting` → `core`; `i18n` → `core`, `catalog`; `drawings`,
`render/scene` → `core`, `catalog` (+ `i18n`); `render/three` → `render/scene` + three; `export` → `core`, `catalog`,
`nesting`, `i18n`, `drawings`; `persistence`, `state` → `core`, `catalog` (+ `i18n`); `ui` → wszystko.
Egzekwowanie (bez narzędzi wymagających starego API TS): referencje projektów TS (`tsconfig.pure.json` bez typów DOM
dla `core`, `catalog`, `nesting`, `i18n`, `drawings`, `render/scene`; `tsconfig.worker.json`; `tsconfig.app.json`;
`tsconfig.node.json`), reguły Biome `noRestrictedImports` / `noRestrictedGlobals` dla czystych folderów oraz testy
czystych folderów w środowisku Node (każde użycie DOM kończy się błędem).

Katalog: **interfejsy** w `src/core/catalog/types.ts` (rdzeń od nich zależy), **implementacje i dane** w `src/catalog/`
(importują typy z rdzenia) — katalog jest wstrzykiwany do `build(project, catalog)`, więc rdzeń nie zna konkretnych
producentów. Wzory ogólne (ugięcie, sufit, waga, nakładanie zawiasu, System 32) w `src/core/formulas/`, wzory
producentów przy ich systemach w `src/catalog/`.

**Kluczowe pliki do utworzenia jako pierwsze:** `src/core/model/schema.ts` (Project v1, zod),
`src/core/geometry/panelFrame.ts` (ramy, `Axis6`), `src/core/catalog/types.ts`, `src/catalog/sliding/sevrollGemini18.ts`,
`src/core/engine/build.ts` + `engine/layout/solve.ts`, `src/core/outputs/exporters/universalCsv.ts`,
`src/core/assembly/planner.ts`, `src/render/scene/buildSceneModel.ts`, `src/drawings/ir.ts`, `src/export/package.ts`,
`fixtures/projects/R1a-szafa-przesuwna-2s.json`.

## Kamienie milowe (najpierw szafa wolnostojąca z drzwiami przesuwnymi, end-to-end)

**Wzorce pierwszego przebiegu** (`fixtures/projects/`; ręczne wyliczenia ze wzorami i źródłami w `docs/fixtures/`,
powstają niezależnie od kodu; oczekiwane diagnostyki są częścią wzorca):
- **R1a** — 1600×2300×650, cokół 100, wieńce między bokami, HDF przybity, 2 skrzydła Sevroll Gemini 18 (uchwyt Fiona),
  2 sekcje (drążek + półka górna | półki). Kontrola ręczna (płyta 18,0): S = 1600 − 2·18 = 1564, H = 2300 − 100 − 2·18
  = 2164 → N = 2; skrzydło d = (1564 − 3 + 17)/2 = 789 × h = 2164 − 42 = 2122; wypełnienie 2120 × 782 (bez obrzeża,
  „wymiar krytyczny ±0,5”); tory 1564 z odcinka 1,70 m. Stawianie: √(2300² + 650²) + 25 ≈ 2415 mm → mieści się
  pod sufitem 2500. Głębokość użytkowa ≈ 552 mm → informacja (< 580).
- **R1b** — 2400×2300×650, 3 skrzydła, 3 sekcje (długie ubrania | półki | 2 krótkie drążki), plecy dzielone
  (> 2050 mm) na przegrodzie najbliższej środka.

Pierwszy system: **Sevroll Gemini 18** (wzory dla dowolnej liczby skrzydeł, wypełnienie z tej samej płyty 18 mm co
korpus). Długości cięcia profili i dokładna głębokość strefy torów Gemini nie są potwierdzone → `verified: false`,
weryfikacja w karcie technicznej Sevroll **przed zamrożeniem wzorca drzwi**. Laguna RAMA/GAMA (podziały wypełnień,
lustra) dochodzi w M5 — to tylko nowy wpis katalogu za tym samym interfejsem.

| Milestone | Zakres | Wynik / akceptacja |
|---|---|---|
| **M0 Fundament** | bootstrap GitHub (niżej); scaffold Vite/React/TS 7/Tailwind/shadcn; Biome + referencje TS (granice); Vitest, fast-check, Playwright, CI, kontrola licencji; dokumenty (CLAUDE.md, PROJECT_STATE, research, ADR, słownik PL–EN); szkielet rdzenia: geometria (`Axis6`, `panelFrame`), `q()`, model v1 (zod, zalążek migracji), komendy edycji + alokator ID, typy katalogu + minimalny katalog (płyta 18 mm z `tAct`, HDF 3 mm, ABS 22×0,8, konfirmat 7×50 + zaślepki, podpórki Ø5, drążek owalny 30×15 ze wspornikami, zestaw i tory Gemini 18, wkręty 3,5×16, gwoździe 1,2×16, kątowniki ścienne, preset profilu hurtowni); harness wyników złotych; spike pdfmake w workerze; R1a/R1b z ręcznym wyliczeniem | `pnpm dev` pokazuje pustą powłokę; CI zielone; wzorce opisane |
| **M1 Szafa przesuwna — silnik i podgląd** | silnik: korpus (boki do podłogi, wieńce między bokami, cokół CK + listwa tylna CKT, HDF przybity z podziałem), światło S×H, `SevrollGemini18.derive` (N, skrzydła, wypełnienia, tory z długości handlowych, wkręty torów), strefa frontu, drzewo podziałów z przegrodami przypiętymi do zakładek, półki stałe i ruchome, drążki (wyśrodkowane w gł. użytkowej, 40–60 mm pod półką), konfirmat + System 32 (przedni rząd 37 mm za strefą frontu), polityka obrzeży, ID i etykiety, lista formatek, BOM, obróbki, reguły pierwszego przebiegu; aplikacja: powłoka z krokami, store z undo, autosave, widok 3D (formatki, skrzydła, przesuwanie), widok 2D z wymiarami, formularz wymiarów i ustawień drzwi; eksport: uniwersalny CSV/XLSX + edytor profilu hurtowni | R1a i R1b konfigurowalne w UI, widoczne w 3D, poprawny CSV; testy własności przechodzą |
| **M2 Edytor wnętrza i drzwi** | edytor wnętrza 2D (podział, scalanie, przeciąganie, przyciąganie do System 32, zakładek i wysokości ergonomicznych), inspektor, panel ostrzeżeń z „Napraw”/„Ignoruj”; edytor drzwi przesuwnych (liczba skrzydeł, uchwyt, tory, materiał wypełnienia), materiały i dekory; zapis pliku JSON i link udostępniania | wnętrze i drzwi R1a/R1b składane myszą, ostrzeżenia działają |
| **M3 Dokumentacja produkcyjna** | rozkrój w workerze + podgląd arkuszy i etykiety; cennik i cena; pełna lista okuć; drzwi: (a) zamówienie na wymiar, (b) lista cięć profili, torów i wypełnień z rozkrojem 1D; karty wierceń PDF, szablony 1:1, DXF; centrum eksportu + ZIP z README | paczka R1a kompletna (bez instrukcji) |
| **M4 Instrukcja montażu** | planer (P0–P11; szablon „na leżąco”: lewy bok → wieńce i półki kol. 1 → przegrody → … → prawy bok; plecy po sprawdzeniu przekątnych, także do krawędzi przegród; cokół, postawienie we 2 osoby, poziomowanie; kątowniki; podpórki, półki, drążki; **tory dopiero w P9**, bo w P5 korpus leży frontem w dół; skrzydła: najpierw tylny tor; regulacja wózków, domykacze, szczotki; zaślepki), renderer kroków, PDF instrukcji; zatwierdzenie wyników złotych; pełny E2E | **pierwsza szafa przesuwna gotowa do zamówienia i montażu** — przegląd z użytkownikiem i test rzeczywisty |
| **M5 Kompletna szafa** | szuflady wewnętrzne GTV H45 (fronty za strefą torów, szerokość ≤ światło skrzydła, automatyczne dystanse), Blum TANDEMBOX; Laguna RAMA/GAMA (podziały, lustra, lista dla szklarza); wiele brył i nadstawki; szablon montażu „na stojąco”; plecy we wpuście; Minifix + kołki; półka na buty, spodniarka, winda; wzorzec R2 (dwie bryły z nadstawkami i szufladami) | szafa przesuwna w pełnej konfiguracji |
| **M6 Drzwi uchylne** | silnik frontów (szczeliny, nakładanie z sąsiedztwa), `HingeSystem` (Blum CLIP top, GTV): liczba, solver nakładania, omijanie półek i przegród, puszki i prowadniki, opcja puszek wierconych w hurtowni; reguła szuflad za zawiasami; edytor frontów („malowanie” drzwi na komórki); wzorzec R3 | szafa z drzwiami uchylnymi |
| **M7 Szafy wnękowe** | wnęka → wymiary (pomiary, pion ścian, przeszkody), maskownice z naddatkiem do docięcia, blenda, `mount: 'niche'` (tory sufit/blenda + podłoga, jedna płaszczyzna drzwi przed wieloma bryłami), Minifix przy ścianach, montaż na stojąco; wzorzec R4 | zabudowa wnękowa (M6 i M7 zależą tylko od M5 — można zamienić kolejność) |
| **M8 Komody, RTV, regały** | szuflady zewnętrzne i fronty szuflad, nóżki, presety regał/komoda/RTV (regał to wariant bez frontów — dostępny wcześniej bez nowego kodu silnika); wzorce R5–R7 | wszystkie typy mebli z v1 |
| **M9 Rozszerzenia** (opcjonalnie) | eksportery konkretnych hurtowni (cienkie mapowania wierszy), wymienny optymalizator rozkroju, kolejne systemy po weryfikacji (Komandor Kallisto, Hettich TopLine L), podgląd ubrań, zbliżenie otworów (CSG), hosting statyczny/PWA, eksport MPR, szablony do druku 3D | wg potrzeb |

Korekty względem szkiców agentów: limit rozstawu przegród 800/650 mm pochodzi z systemu GTV Overline, więc jest
**parametrem systemu drzwi**, a nie regułą globalną; głębokość pod wieszaki: ostrzeżenie < 550 mm, informacja < 580 mm
(szafy przesuwne 600–650 mm tracą ~90 mm na strefę torów); zapas do montażu na stojąco = H + 10 mm + część systemu
nad korpusem (u nas tory są pod wieńcem, więc H + 10 — wartość „+ 40 mm” z IKEA PAX dotyczy szyny na korpusie).

## Bootstrap GitHub i sposób pracy (pierwsze kroki po akceptacji planu)

1. `git init -b main`, `.gitignore`, `.gitattributes` (LF), scaffold + dokumenty → pierwszy commit na `main`.
2. `gh repo create adekpp/konfigurator-mebli --private --source . --remote origin --push`.
3. GitHub Project „Konfigurator mebli” (`gh project create --owner adekpp`, `gh project link`); pole Status:
   **Backlog, Ready, In Progress, Review, Done**; pole Priority: **P0–P3** (Project jest nowy, więc nie ma czego nadpisać).
4. Etykiety: `type:epic|feature|bug|chore|spike`, `area:core|catalog|ui|3d|drawings|export|assembly|infra|docs`,
   `blocked`, `needs-verification` (dane katalogu bez potwierdzenia producenta).
5. Milestones M0–M9 z opisem rezultatu; w każdym epik z natywnymi sub-issues. Zadania M0–M1 szczegółowo (Ready),
   M2–M9 zgrubnie (Backlog), doprecyzowane przy starcie milestone'u. Treść zadań: *Context, Goal, Acceptance criteria,
   Technical notes, Dependencies, Verification*.
6. `docs/PROJECT_STATE.md` (cel, aktywny milestone, URL Projectu, mapowanie statusów i priorytetów, gdzie są
   przekazania pracy) + link z README.
7. Repo `CLAUDE.md`: język (UI, dokumentacja i komentarze po polsku, identyfikatory po angielsku), komendy, granice
   architektury, zasada „każda liczba w katalogu ma źródło i flagę `verified`”, testy (wzory z odnośnikiem do źródła,
   wyniki złote nigdy nie aktualizują się automatycznie), workflow: issue → gałąź `issue/<nr>-<opis>` → PR
   (`Closes #nr`) → zielona weryfikacja (od ADR 0007 `pnpm verify --pr <nr> --merge`, wcześniej
   `gh pr checks --watch`) → squash merge wykonywany przez agenta (zgoda użytkownika z 2026-12-04; GitHub nie
   wymusza bramki, więc pilnuje tego procedura) →
   przekazanie pracy (Agent handoff) w issue/PR.
8. ADR (`docs/adr/`): 0001 stos (SPA, React 19.3 + R3F, TS 7 + Biome); 0002 architektura silnika (czysty rdzeń,
   `BuildResult`, drzewo podziałów); 0003 konwencje geometrii i liczb (ramy, D1/S1, zaokrąglanie); 0004 format listy
   formatek (wymiar gotowy vs do cięcia, D1–S2, profil hurtowni); 0005 katalog (wzory w TS, `verified` + źródła);
   0006 rozkrój (kod Nagatani za interfejsem `Nester`); później: 0007 weryfikacja lokalna zamiast GitHub Actions.
9. Pełne raporty researchu i projektowe (z URL-ami źródeł) w `docs/research/`: `01-konfiguratory-i-formaty.md`,
   `02-materialy-korpus-zlacza.md`, `03-okucia.md`, `04-projekt-silnika.md`, `05-projekt-aplikacji.md`.
   PDF-y producentów nie są w repozytorium — pobiera się je z URL-i podanych w raportach.

## Weryfikacja

- **Komendy:** `pnpm lint` (`biome ci`), `pnpm typecheck` (`tsc -b`), `pnpm test` (Vitest: jednostkowe, własności,
  złote), `pnpm build` (+ budżet rozmiaru), `pnpm e2e` (Playwright; zrzuty tylko w obrazie Docker
  `mcr.microsoft.com/playwright:v1.65.2-noble`). Wszystko w `pnpm verify` na czystej kopii HEAD PR-a przed jego
  scaleniem (ADR 0007; do 2026-12-04 CI na GitHub Actions, nightly także na windows-latest).
- **Wzory:** testy tabelaryczne, każdy przypadek z odnośnikiem do PDF producenta (np. Sevroll d = (D − 3 + Z)/N,
  Laguna bP = (S − 12)/2, Blum B i liczba zawiasów, GTV H45 LW − 25,4, L_max ≈ 740 / 590 mm, sufit dla 2400×600
  → 2499 mm). Pozycje `verified: false` mają testy oznaczone `assumption:`.
- **Niezmienniki (fast-check, także sekwencje komend edycji):** budowanie nie rzuca wyjątków i jest deterministyczne
  (także po JSON); formatki się nie przenikają; otwory mieszczą się w formatkach i nie kolidują; każdy styk ma ≥ 2
  złącza; komórki + dzielniki = wymiar (±1 mm); formatki mieszczą się w arkuszu albo jest błąd; szczeliny frontów ≥
  minimum; BOM = rozmieszczone okucia; każdy element pojawia się w dokładnie jednym kroku montażu; klucze PartKey
  stabilne przy zmianie wymiarów; **szafa przesuwna:** żaden element wnętrza nie wchodzi w strefę frontu, Σ szerokości
  skrzydeł − Σ zakładek ∈ [S − 3 − N, S − 3], pod każdą zakładką jest przegroda, tory mieszczą się w odcinkach
  handlowych, liczba wkrętów zgodna z wzorem rozstawu.
- **Wyniki złote R1a/R1b:** CSV formatek, lista okuć, kody diagnostyk, lista kroków i kluczowe SVG w
  `fixtures/golden/`, porównywane w PR (nigdy nie aktualizowane automatycznie); zgodne z ręcznym wyliczeniem
  w `docs/fixtures/`.
- **Eksport:** CSV bajt po bajcie (BOM, CRLF, `;`, przecinek); XLSX rozpakowany i sprawdzony; PDF przez pdfjs
  (format A4, tekst „Zażółć gęślą jaźń”, kwadrat kalibracyjny = 141,73 pt).
- **E2E:** preset → wymiary → przegroda → drążek → wypełnienia drzwi → naprawa ostrzeżenia → eksport ZIP (pobranie,
  rozpakowanie, lista plików, zawartość CSV) → link udostępniania w nowej przeglądarce → przeładowanie przywraca autosave.
- **Ręcznie:** `pnpm dev` → R1a przez UI; otwieranie i przesuwanie drzwi w 3D; CSV otwarty w polskim Excelu; wydruk
  szablonu 1:1 i pomiar kwadratu 50 mm; porównanie wymiarów skrzydeł z PDF Sevroll i niezależnym kalkulatorem.
- **Test rzeczywisty (na koniec M4, z użytkownikiem):** zamówienie formatek R1a (lub mniejszego mebla testowego)
  w hurtowni na podstawie eksportu, montaż wg instrukcji; każda rozbieżność → issue.

## Ryzyka i otwarte kwestie

- Dane okuć oznaczone jako niezweryfikowane (GTV Axis Pro, tyły LEGRABOX, EB w ArciTech, Laguna TWIN 10 mm,
  Valcomp/Raumplus/TopLine L, praktyka „3 mm”, rozpiętość drążka, udźwig windy GTV) → flaga `verified: false`,
  komunikat w UI i w README paczki; weryfikacja w PDF/u producenta przed produkcją.
- Grubość rzeczywista płyty (18,0–18,6) zmienia pasowania → `tAct` per dekor, edytowalna.
- Ekosystem TS 7 jest młody (JS API dopiero w 7.1) → Biome; awaryjnie alias `@typescript/typescript6` dla narzędzi.
- Optymalizator Nagatani jest młody → kod skopiowany, izolowany, z własnymi testami; awaryjnie własna heurystyka.
- Determinizm zrzutów WebGL → wzorce tylko z obrazu Docker (Linux).
- Rozkrój w aplikacji jest orientacyjny (liczba arkuszy → cena); hurtownia i tak optymalizuje po swojemu.

## Załącznik A — konfiguratory, programy, formaty hurtowni (wnioski z researchu)

**Najbliżsi „konkurenci” (PL) — wzorzec dla naszych wyników:**
- **Meble BIS** (meble-bis.com.pl/konfigurator): wymiary z dokładnością do mm (W 100–2800, H 100–2700, D 150–1000),
  siatka komórek z łączeniem/dzieleniem, przeszkody (parapet, belka, rury), ostrzeżenia „front za szeroki / półka za długa”.
  Za 29 zł daje ZIP: lista formatek, rozkroje, okucia, etykiety, karty wierceń, MPR/DXF, CSV do hurtowni, instrukcja
  + przewodnik „który plik do której hurtowni”.
- **Tektonis**: start od miejsca (wnęka/ściana/L/U/skos), nierówne ściany (3 pomiary), wymiarowanie, PDF, CSV, DXF wierceń.
- Inne: Tylko (suwaki „density”, instrukcja generowana per zamówienie, ponumerowane elementy), Pickawood (drążek 50 mm
  pod półką, system 32 mm, szuflady wewnętrzne węższe o 5 cm przy przesuwnych / 10 cm przy uchylnych), IKEA PAX
  (zapas pod sufitem: +1 cm przy drzwiach uchylnych, +4 cm przy przesuwnych), Goryniak (kliknięcie otwiera drzwi),
  meine möbelmanufaktur i Schrankwerk (pomiar wnęki: najmniejszy z pomiarów, minus 3–6 cm luzu).
- Programy profesjonalne: PRO100 (lista formatek, notacja `-` / `=` przy wymiarze = 1 lub 2 obrzeża),
  Polyboard (reguły okuć i obróbek, OptiCut CSV z wymiarem netto), OpenCutList (kolumny `edge_xmin/xmax/ymin/ymax`).

**15 pomysłów do skopiowania (priorytet):** 1) edytor wnętrza jako siatka komórek z łączeniem i dzieleniem
oraz „malowaniem” elementów; 2) silnik reguł z ostrzeżeniami i podpowiedziami naprawy; 3) start od wnęki
z automatycznym luzem montażowym; 4) przeszkody i wcięcia; 5) otwieranie drzwi i wysuwanie szuflad kliknięciem;
6) widok 2D z wymiarami; 7) gotowe układy (presety); 8) cena rozbita na płytę, okucia i usługi; 9) podgląd ubrań
i oświetlenia; 10) zapis bez konta (link w URL + localStorage); 11) instrukcja tworzona dla konkretnego mebla,
z ponumerowanymi elementami; 12) paczka plików z opisem, który plik trafia do której hurtowni; 13) sprawdzanie
reguł hurtowni przed eksportem (min./max. wymiar, obrzeża); 14) widok obrzeży i kierunku słojów;
15) moduł drzwi przesuwnych (1–6 skrzydeł, wymiary skrzydeł, długość szyn, szprosy i wypełnienia, limity systemu).

**Format listy formatek (do implementacji):**
- Hurtownie oczekują **wymiaru gotowego (z obrzeżem)**; pierwszy wymiar = **Długość wzdłuż słojów**; flaga ważności
  słojów; obrzeże **osobno dla każdej krawędzi** (D1, D2 = krawędzie wzdłuż długości; S1, S2 = wzdłuż szerokości).
- Wewnętrznie trzymamy tożsamość krawędzi D1/D2/S1/S2 (zawiasy i wiercenia od niej zależą); eksport mapuje na notacje:
  PRO100/meble.pl (`-`/`=`), Forpłyt (4×1/0, cm), eRozrys/NCS (front/back/left/right; używany przez DLH, B-Krang,
  Merkury Sieradz, formatowanie.net), Optimik (EdgeCodeT/R/B/L), OpenCutList (`edge_*`).
- Kolumny CSV/XLSX (osobny arkusz na materiał i grubość, mm): `Lp; ID_etykiety; Nazwa; Moduł; Materiał(kod dekoru); Gr;
  Długość; Szerokość; Ilość; Słoje(1/0); D1; D2; S1; S2; Legenda obrzeży; Cięcie netto; Obróbki; Uwagi`.
  CSV: UTF-8 z BOM, separator `;`, CRLF (jak przykład meble.pl).
- Parametry hurtowni: arkusz 2800×2070, okrawanie 15 mm na krawędź (meble.pl), tolerancja ±1 mm,
  min. formatka np. 100×240 (meble.pl), rzaz konfigurowalny (2,8–4,4 mm). Usługi: puszki Ø35 (np. X 22,5 / Y 100 / Z 13),
  rowek pod HDF, kołki, mimośrody, System 32.
- Ceny orientacyjne (netto): cięcie ~3 zł/mb lub ~5 zł/formatka, obrzeże 22/1 ~3–5 zł/mb, 42/2 ~6–9 zł/mb,
  puszka 2,5–6 zł, rowek HDF 5–7 zł/mb, otwór kołek 2 zł → domyślny edytowalny cennik.

**Open source do wykorzystania (licencje pozwalające):**
- `Manwe-777/furniture-designer` (MIT, TS + three.js) — wzorzec architektury: wszystkie widoki z jednej płaskiej
  listy formatek (`buildDesign() → Part[]`), walidacja reguł hurtowni, XLSX per materiał, harmonogram wierceń.
- Optymalizacja rozkroju: `Nagatani/wood-cutting-optimizer` (MIT, TS/WASM, gilotyna, rzaz, blokada słojów),
  `rmzlb/gomory` (MIT, TS, dwuetapowa gilotyna), `tyschroed/guillotine-packer` (MIT, TS).
- Rysunki/geom.: `microsoft/maker.js` (Apache-2.0: SVG/DXF/PDF), `three-bvh-csg` (MIT: otwory w 3D).
- Tylko do wglądu (GPL lub bez licencji): OpenCutList, `master-robe-builder` (model zachodzenia drzwi przesuwnych).
- Generowanie instrukcji: rozdzielenie *planera* (kolejność montażu) od *prezentera* (rysunki kroków), Agrawala 2003.

## Załącznik B — materiały, korpus, złącza, półki (domyślne wartości silnika)

Pełny raport ze źródłami trafi do repo jako `docs/research/02-materialy-korpus-zlacza.md`.
Oznaczenia: [P] = wartość producenta, [D] = wyliczenie, [!] = słabe źródło → parametr edytowalny.

| Parametr | Domyślnie | Uwagi / źródło |
|---|---|---|
| Płyta korpusu i półek | płyta wiórowa laminowana 18 mm (P2); **grubość rzeczywista per dekor** (18,0; dekory strukturalne ok. +0,6) | Egger/Pfleiderer: tolerancja ±0,3 mm; „18 mm” bywa 18,3 |
| Arkusz | 2800×2070, słoje wzdłuż 2800; HDF 3 mm 2800×2070 | Egger, Kronospan, Swiss Krono; Kronospan ma też 5600×2070 |
| Waga (dla zawiasów, wywrotności) | wiórowa 18 mm ≈ 11,7 kg/m²; 16 mm ≈ 10,4; 25 mm ≈ 16,3; HDF 3 mm ≈ 2,7 | gęstość wiórowej ≈ 650 kg/m³ |
| Rzaz / okrawanie | 4,4 mm / 10 mm na krawędź arkusza — **profil hurtowni** (meble.pl: 15 mm) | HOMAG/Schelling 2,8–4,4 mm |
| Obrzeża | ABS 22×0,8 na przednich krawędziach korpusu i półek oraz widocznych krawędziach zewnętrznych; fronty 22×2 dookoła; tył i krawędzie ukryte bez obrzeża | Ostermann, praktyka PL, nobilia |
| Wymiar netto/brutto | przechowujemy **wymiar gotowy**; eksport podaje oba (cięcie = gotowy − obrzeża po obu przeciwległych krawędziach) z jawnym nagłówkiem | brak jednej konwencji na rynku |
| Plecy | HDF 3 mm we wpuście 4×6 mm, 10 mm od tylnej krawędzi → plecy = wymiar wewnętrzny + 2·(głęb. wpustu − 1) = +10 mm; opcja tania: HDF przybity, wymiar zewn. − 4 mm, gwoździe 1,2×16 co ~100 mm (po sprawdzeniu przekątnych); plecy szersze niż 2050 mm → podział (przegroda lub listwa H) | nobilia: wpust 4–6 mm; odsunięcie wpustu 5–19 mm wg forów [!] |
| Wieńce | domyślnie między bokami: L = W − 2t; opcja wieniec nakładany (bok = H − t) | [D] |
| Cokół | 100 mm; wolnostojąca: listwa cokołowa z płyty między bokami; nierówna podłoga: nóżki regulowane 100 mm + cokół na klipsach | nobilia 70/100/150/200; Hettich/GTV nóżki 100 mm |
| Złącze DIY (domyślne) | **konfirmat 7×50**: lico Ø7 na wylot + pogłębienie Ø10; czoło Ø5×35 w osi t/2; pierwszy 37 mm od przodu i tyłu, kolejne co ≤ 224 mm (300 mm → 2–3 szt., 600 mm → 4 szt.); zaślepki na widocznych bokach | Hettich, Würth (wiertło stopniowe 5/7/10) |
| Złącze alternatywne | **Minifix 15 + kołki 8×35**: puszka Ø15 gł. 13,5 (18 mm), B = 34, otwór w czole Ø8 w osi 9,0; trzpień M200 w Ø5×12; 2 mimośrody + 2 kołki na złącze do 600 mm | Häfele 23T7 |
| Siatka otworów | System 32: Ø5, gł. 12 (≤ t − 5), raster 32 mm, rzędy 37 mm od przodu i 37 mm od lica pleców | jedna logika dla szablonu i CNC |
| Półki ruchome | podpórki metalowe Ø5 z blokadą (≥ 10 kg/szt.), 4 szt./półkę, ±3 otwory wokół pozycji; przegroda z półkami po obu stronach → otwory przelotowe + podpórki Duplo; półka cofnięta 15 mm od frontu, 2 mm luzu do pleców | EN 16337 nośność; Hettich, Häfele |
| Półka stała ukryta | Rafix 20 (Ø20 w licu półki, linia 37 mm, zaczep w otworze Ø5) — opcja | Häfele |
| Ugięcie półki | δ = 5·p·L⁴ / (32·E·t³) (nie zależy od głębokości); L_max = (0,032·E·t³ / (p·k))^(1/3) dla limitu 0,5% L (EN 16122); E: wiórowa 1600, MDF 2200, sklejka brzozowa 7863 N/mm²; k = 1,5 (pełzanie); obciążenia: ubrania 0,5 kg/dm², książki 1,0 kg/dm² → dla 18 mm: **ostrzeżenie > ~740 mm (ubrania) / ~590 mm (książki)**, blokada > 900 mm z podpowiedzią (25 mm lub przegroda) | CATAS (EN 16122), Sagulator, Purdue |
| Rozstaw przegród | ≤ 800 mm (≤ 650 mm przy drzwiach przesuwnych > 35 kg) | GTV Overline, Murator |
| Limity jednej bryły | szer. ≤ 1000 mm (ostrzeżenie), wys. ≤ 2780 mm (długość arkusza), gł. 600 (wieszaki) lub 350 (składane) | IKEA PAX, arkusz |
| Stawianie szafy | wymagane: sufit ≥ √(H² + D²) + 25 mm; inaczej montaż na stojąco (H + 10 mm + część systemu drzwi nad korpusem; „+ 40 mm” z IKEA PAX dotyczy szyny montowanej na korpusie) lub podział na korpus + nadstawkę | IKEA PAX zgadza się z tą regułą (margines ~2 cm) |
| Mocowanie do ściany | zawsze dla szaf i wysokich mebli: 2 kątowniki u góry + kołki dobrane do ściany (poza zestawem) + ostrzeżenie | EN 14749:2016+A1:2022; siła wywrócenia ≈ m·g·(D/2)/H (≈ 110 N dla 92 kg) |
| Szafa wnękowa | projekt wg **najmniejszego** z pomiarów; boki 2 mm poniżej sufitu; maskownica 50 mm przy ścianie nie w pionie [!] | Murator, kb.pl |
| Ergonomia | gł. wewn. pod wieszaki ≥ 580 mm; drążek: długie ubrania ≥ 1500 mm wolnej wysokości, krótkie 1000–1100; drążek ≥ 60 mm pod półką; półki co 250–380 mm; szuflady wewn. 80–120 mm | Murator, Castorama, Houzz |
| Normy (tylko informacyjnie) | EN 14749:2016+A1:2022 (wymagania), EN 16122 (metody badań: ugięcie 0,5% L przy 1,0/1,5 kg/dm²; drążek 4 kg/dm; mocowanie 200 N), EN 16337 (podpórki); REACH 2023/1464: formaldehyd ≤ 0,062 mg/m³ od 6.08.2026 | CATAS, iTeh |

**Kolejność montażu (do generatora instrukcji):** 1) sprawdzenie elementów i miejsca pracy (1–1,5 m wokół);
2) okucia na płasko (kołki, trzpienie, prowadniki, prowadnice, gniazda drążków); 3) wieńce i półki stałe do jednego
boku, potem drugi bok; 4) korpus frontem w dół, wyrównanie przekątnych, plecy (wsunąć przed zamknięciem korpusu albo
przybić); 5) cokół/nóżki, postawienie (2 osoby), poziomowanie; 6) łączenie korpusów, mocowanie do ściany;
7) półki, drążki, wnętrze, potem drzwi i szuflady, regulacja zawiasów; 8) zaślepki.
Styl IKEA: bez słów lub z minimum tekstu, jedna czynność na krok, strona inwentarza z liczbą elementów, numer części
przy rysunku okucia, ikona „2 osoby” (elementy > 1,5 m lub > 25 kg [!]), ostrzeżenie o mocowaniu do ściany.
Najczęstsze błędy przy montażu DIY to zła kolejność (45%) i odwrócone płyty (15%) → instrukcja musi pokazywać
orientację elementu (np. strona z otworami lub obrzeżem).

## Załącznik C — zawiasy, szuflady, wyposażenie szafy, drzwi przesuwne (wzory)

Pełny raport ze źródłami trafi do repo jako `docs/research/03-okucia.md`. Oznaczenia: KB = szerokość korpusu,
KD = grubość boku, LW = szerokość wewnętrzna, NL = długość nominalna prowadnicy, S/H = światło otworu.

**Zawiasy puszkowe** (Blum CLIP top BLUMOTION 110° jako premium, GTV 110° z cichym domykiem jako budżet; Hettich Sensys jako alternatywa):
- Puszka Ø35, głębokość 13 (Blum) / 12,8 (Sensys); odległość krawędzi puszki od krawędzi drzwi B = 3–7
  → środek puszki = B + 17,5 (usługa hurtowni zwykle 22,5 mm, czyli B = 5). Prowadnik na linii 37 mm, otwory co 32 mm.
- Nakładanie (Blum): **FA = X + B − H**, X = 11 (nakładany), 1,5 (półnakładany), −7 (wpuszczany); H = podkładka 0/3/6/9.
  Wartość B wyliczana z FA: nakładany FA = KD − 1,5 → B = KD − 12,5; półnakładany FA = (KD − 3)/2 → B = FA − 1,5;
  wpuszczany ze szczeliną r → B = 7 − r. Różnice rzędu 0,5 mm kasuje regulacja boczna ±2 mm.
- Fronty (praktyka PL, zgodna z minimalnymi szczelinami Blum dla T ≤ 22): pojedyncze drzwi = KB − 3 × KH − 3;
  para drzwi = (KB − 6)/2 każde (1,5 mm na zewnątrz + 3 mm w środku).
- Liczba zawiasów (Blum, przy szer. 600): ≤ 700 mm → 2 szt. (4–6 kg); ≤ 1500 → 3 (6–12 kg); ≤ 2200 → 4 (12–17 kg);
  ≤ 2500 → 5 (≤ 22 kg); 6 → ≤ 27 kg; 7 → ≤ 32 kg; drzwi ~650 mm szerokości: +1 zawias. GTV: progi 800/1500/2000/2500.
  Waga z materiału (wiórowa 18 mm ≈ 13 kg/m², przyjmujemy wartość zawyżoną dla bezpieczeństwa). Maks. szerokość drzwi
  uchylnych 600 (650 z dodatkowym zawiasem). Zawiasy 100 mm od góry i dołu, reszta równo; rozstaw skrajnych > szerokość
  drzwi; przesunięcie o 20–40 mm, gdy koliduje z półką, drążkiem lub przegrodą.
- Wysunięcie zawiasu do wnętrza: drzwi przy 90° wchodzą 12 mm, ramię 21,5 mm (110°, podkładka 0) → szuflady wewnętrzne
  za drzwiami uchylnymi: listwa dystansowa ≥ 15 mm (≥ 25 mm na wysokości zawiasu) albo zawias 155° z zerowym
  wysunięciem (Blum 71B7550).

**Szuflady:**
- Budżet — prowadnice kulkowe H45 (GTV): szer. skrzynki = LW − 25,4 (2 × 12,7); boki NL × h; czoło i tył między bokami
  (szer. skrzynki − 32) × h przy płycie 16 mm; dno HDF ≈ szer. skrzynki × NL (przybite od spodu); h = front − 30…40;
  gł. wewn. ≥ NL + 10; szer. skrzynki ≤ NL. NL 250–600 co 50.
- Premium — Blum TANDEMBOX antaro: dno (LW − 75) × (NL − 24); tył LW − 87 × wysokość (N 69 / M 84 / K 116 / C 167 /
  D 199); gł. wewn. ≥ NL + 3; NL 270–650; szuflada wewnętrzna: czoło LW − 132. Hettich ArciTech: dno NL − 24,5 ×
  (LB − 2·EB − 52,5), tył LB − 2·EB − 64; otwory prowadnicy 37 i 37 + b1 (b1 zależne od NL). Szczegóły zweryfikować w PDF.
- Szuflady wewnętrzne przy drzwiach przesuwnych: front szuflady za strefą torów (tor podwójny 77–80 mm + 10–20 mm luzu),
  przegrody pod środkami zakładek, szerokość szuflady ≤ światło jednego skrzydła.

**Wyposażenie szafy:**
- Drążek owalny 30×15 (stal/alu) lub okrągły Ø25; wsporniki końcowe; podpora środkowa powyżej 1000 mm; długość drążka =
  światło − 2…4 mm; oś drążka 40–60 mm pod półką, wyśrodkowana w głębokości.
- Wysokości: długie ubrania 1500–1700, kurtki 1200, koszule i spodnie 1000 (od podłogi do drążka);
  półki gł. 350–400, rozstaw 250–380, buty 170–200 (kozaki 450).
- Winda ubraniowa (pantograf): GTV 83/115 → światło 875–1200, 8 kg; GTV 45/60 → 545–700; Häfele 620–950 / 870–1190.
  Spodniarka GTV ELITE: serie 600–900 (zakres regulacji 60 mm), min. głębokość korpusu 500.

**Drzwi przesuwne** (w PL dominują Laguna, Sevroll, Komandor; Valcomp to głównie zestawy DIY; Raumplus premium):
- Laguna RAMA na torze GAMA (płyta 16/18 lub lustro 4 mm): szer. wypełnienia płyta bP = (S − 12)/2, (S − 2)/3,
  (S + 9)/4, …; lustro bL = (S + 5)/2, (S + 25)/3, …; wys. hP = H − 128 (płyta), hL = H − 119 (lustro);
  uchwyt pionowy LR = H − 47; ramiaki R = bP − 29 (lustro bL − 38); tor podwójny 77,2 mm głębokości.
- Sevroll Gemini 18 (płyta 18 mm, ≤ 50 kg/skrzydło): szer. skrzydła d = (S − 3 + Z)/N, Z = 17·(N − 1) dla Fiona
  lub 31·(N − 1) dla Oaza; wys. h = H − 42 (H − 44 dla domykaczy Top SV i Central SV); płyta hp = h − 2, dp = d − 7;
  tory w odcinkach 1,70 / 2,35 / 3,00 / 4,05 / 6,00 m.
- Komandor Kallisto 29 (bezramowy, 16–19 mm): skrzydło (S + 20)/2, wys. 1800–2750, szer. 400–1400, ≤ 50 kg;
  tor = światło − 1. Hettich TopLine L / Häfele Slido / HAWA — premium do zabudów w korpusie (później).
- Zasady: liczba skrzydeł n = ceil(S / 1000), min. 2 (typowo 1000–1300 szer., 2300–2400 wys.);
  strefa torów ≈ 40 mm na tor (podwójny ≈ 80 mm) + 10–20 mm luzu → **gł. użytkowa = gł. − strefa torów**
  (pod wieszaki potrzeba ≥ 550–600, czyli wnęka 650–700); przegrody pod zakładkami; maskownice 20–50 mm przy ścianach,
  skrzydło zachodzi na nie ≥ 10 mm. Montaż: tory równo z krawędzią, wkręty 3,5×16: pierwszy 50 mm od końca, dalej
  co ≤ 200 (góra) / ≤ 400 (dół), według instrukcji Kallisto (w Gemini do weryfikacji); najpierw skrzydło wewnętrzne;
  pion ustawia się śrubami wózków; potem domykacze i szczotki.
- Dla DIY silnik podaje dwie ścieżki: **(a) zamówienie drzwi na wymiar** (światło W×H, liczba skrzydeł, wypełnienia —
  tak zamawia się np. w Superszafy) oraz **(b) listę cięć** profili, wypełnień i torów do samodzielnego złożenia zestawu.

**Luki do weryfikacji przed produkcją** (oznaczone w katalogu jako `verified: false`): wzory GTV Axis Pro, wysokości tyłów
LEGRABOX, znaczenie EB w ArciTech, tabela Laguna TWIN 10 mm, Valcomp/Raumplus/TopLine L, praktyka „3 mm” (brak źródła
producenta), maks. rozpiętość drążka bez podpory, rozbieżność udźwigu windy GTV (9 vs 12 kg).
