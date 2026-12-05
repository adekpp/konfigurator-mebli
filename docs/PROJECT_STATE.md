# Stan projektu

Ten plik jest punktem wejścia do śledzenia prac. Bieżący stan zadań żyje w GitHubie — tutaj są tylko stałe
informacje i odnośniki.

## Cel

Konfigurator mebli dla majsterkowiczów (rynek PL): z konfiguracji szafy, regału lub komody powstaje model 3D,
lista formatek dla hurtowni, lista okuć, karty wierceń, szablony 1:1 i instrukcja montażu — w oparciu o realne
wymiary i dokumentację producentów. Pierwszy wzorzec: szafa wolnostojąca z drzwiami przesuwnymi (R1a/R1b).

## Śledzenie

W M7 krokiem **Wnęka** można wprowadzić pomiary, przeszkody i mocowania oraz wyprowadzić wspólne drzwi i paczkę produkcyjną dla kilku korpusów. [Wzorzec R4 i zakres sprawdzenia na miejscu](fixtures/R4.md)

- Repozytorium: https://github.com/adekpp/konfigurator-mebli (prywatne)
- GitHub Project: https://github.com/users/adekpp/projects/1 („Konfigurator mebli”, pola Status i Priority)
- Kamienie milowe: M0–M9 (opis rezultatu w każdym milestonie; szczegóły w `docs/plan-wdrozenia.md`)
- Epiki: #1 (M0) … #10 (M9); zadania są ich natywnymi sub-issues
- Ukończone są **M0 Fundament** (epik #1), **M1 Szafa przesuwna — silnik i podgląd** (epik #2) oraz
  **M2 Edytor wnętrza i drzwi** (epik #3).
- W **M3 Dokumentacja produkcyjna** (epik #4) centrum eksportu zbiera rozkrój i etykiety (#34), listę okuć (#35),
  dokumenty drzwi (#36) i wierceń (#37) w paczce ZIP (#38). M3 czeka na odbiór wydruku.
- W **M4 Instrukcja montażu** (epik #5) planer (#39) wiąże części i okucia z kolejnością czynności.
  Instrukcja A4 z ilustracjami (#40) jest dostępna w eksporcie oraz w paczce projektu.
  Odbiór cyfrowy R1a/R1b obejmuje wyniki złote i scenariusz od edycji po ZIP (#41). Test rzeczywisty z użytkownikiem ma osobne zgłoszenie (#42).
- W M5 edytor obsługuje szuflady wewnętrzne GTV H45 (#90) oraz osobne korpusy i nadstawki (#91).
  Wymiary i wynik materiałowy można sprawdzić w [przykładzie szuflady](fixtures/gtv-h45-prestige.md) oraz
  [przykładzie czterech korpusów](fixtures/M5-korpusy-2x2.md). Dobór wkrętów do zakupionej prowadnicy opisuje #94.
- Szuflady wewnętrzne [Blum TANDEMBOX antaro M/K](fixtures/blum-tandembox-antaro.md) mają osobne boki stalowe,
  aluminiowy front i formatki 16 mm (#100). Mocowania tyłu i dna są przedmiotem #109, a masa ruchomych okuć — #110.
- [Wyposażenie garderoby GTV](fixtures/gtv-wyposazenie-garderoby.md) obejmuje wysuwaną półkę na buty, spodniarkę
  i dwa warianty pantografu hydraulicznego (#103). Rysunki, wykaz zakupowy i instrukcja uwzględniają wybrany model.
- Wzorzec [R2](fixtures/R2.md) łączy dwie bryły z nadstawkami i dwiema szufladami. Dla systemu [Laguna RAMA/GAMA](fixtures/laguna-rama-gama.md) można dobrać osobne wypełnienia skrzydeł i pobrać wymiary, obróbkę krawędzi i zabezpieczenie tafli dla szklarza (#95).
- W M5 wybór złączy korpusu obejmuje konfirmaty i [Minifix 15 z kołkami](fixtures/minifix-15.md).
  Przy [montażu pionowym](fixtures/montaz-pionowy.md) planer sprawdza miejsce na ruch płyt i dostęp narzędzia (#101, #106).
- M8 obejmuje regał R5, komodę R6 na nóżkach i szafkę RTV R7 z szufladami zewnętrznymi. Nowe wzorce mają blat na bokach z ukrytymi złączami Minifix (#144). [Dobór konstrukcji, wymiary, okucia i źródła](fixtures/R5-R7.md).
- Karty wierceń i szablony 1:1 mają format PDF. Do odbioru #37 pozostaje pomiar kwadratu 50 × 50 mm
  i podziałki 100 mm na wydruku A4. Próba DXF zależy od potrzeb pierwszego wykonawcy CNC (#84).
- Ścieżka od wymiarów do zamówienia (#126) korzysta z domyślnych parametrów wzorca. Paczka rozdziela płyty korpusu
  i wnętrza od płyt frontów. Własne ilustracje okuć służą do ich rozpoznania. Wymiarowanie kart i szablonów wynika
  z geometrii produkcyjnej. Frezowanie gniazd Gemini pozostaje w zakresie weryfikacji #43.
- [Katalog producentów](katalog-producentow.md) opisuje obsługiwane materiały, rodziny okuć i warunki dodawania
  wariantów (#134). Gotowe fronty na wymiar mają własną ścieżkę zamówienia do wdrożenia w #135.
- Konfigurator podaje ilości potrzebne do zamówienia. Wycena zamówienia należy do wybranej hurtowni,
  ponieważ dostawcy stosują różne stawki i zasady rozliczeń.
- Weryfikacja danych przed produkcją pozostaje w zgłoszeniach #43, #44, #56, #57, #58 i #76. Aplikacja oznacza użyte
  pozycje niezweryfikowane w diagnostyce.

- W M6 (#113) wzorzec R3 łączy fronty uchylne nakładane lub wpuszczane, dobór zawiasów Blum/GTV, wymagania pełnego wysuwu szuflad i zamówienie puszek w hurtowni. [R3 i dane rzeczywistych SKU](fixtures/R3.md)
- Szafa bez pleców może mieć osobne drzwi przesuwne od przodu i od tyłu (#148). Podgląd i dokumentacja korzystają z dwóch zestawów i wspólnej głębokości wnętrza. [Przykład i przygotowanie montażu](fixtures/szafa-dwustronna.md)
- Komora może mieć drążki od przodu i tyłu, nad sobą lub w czterech miejscach (#150). Dostępna przestrzeń uwzględnia drzwi i wymiary ubrań. [Przykład oraz sposoby usztywnienia](fixtures/szafa-dwustronna.md)
- Do zawiasów Blum i GTV dołączył Hettich Sensys TH 52 (#152). Podgląd 3D może pokazać osadzone zawiasy, prowadnice i mimośrody, a lista okuć otwiera bryły części i dokumentację. [Rodziny, dane i pliki CAD producentów](katalog-producentow.md#okucia)
- Do szuflad drewnianych doszły ukryte prowadnice Hettich Quadro 400/500 i GRASS Dynapro 500 (#153). System wpływa na skrzynkę, obróbkę, kompletację i model 3D. [Prowadnice ukryte i przykład](fixtures/prowadnice-ukryte.md)

## Konwencje

| Pole | Wartości | Gdzie |
|---|---|---|
| Status | Backlog → Ready → In Progress → Review → Done | pole „Status” w Projekcie (źródło prawdy) |
| Priorytet | P0 (blokuje) · P1 (ważne teraz) · P2 (normalne) · P3 (kiedyś) | pole „Priority” w Projekcie |
| Typ | `type:epic`, `type:feature`, `type:bug`, `type:chore`, `type:spike` | etykiety |
| Obszar | `area:core`, `area:catalog`, `area:ui`, `area:3d`, `area:drawings`, `area:export`, `area:assembly`, `area:infra`, `area:docs` | etykiety |
| Blokady | `blocked` + opis w issue (co jest potrzebne, kto odblokuje, jak wznowić) | etykieta + treść issue |
| Weryfikacja danych | `needs-verification` — wartość katalogu bez potwierdzenia producenta | etykieta |

- Hierarchia: milestone → epik (issue `type:epic`) → zadania (natywne sub-issues) → PR.
- Gałęzie: `issue/<nr>-<krótki-opis>`; PR z `Closes #<nr>`; squash merge przez agenta po zielonej weryfikacji
  lokalnej `pnpm verify --pr <nr> --merge` (raport w komentarzu PR). Repo nie używa GitHub Actions (ADR 0007).

## Gdzie szukać bieżącej pracy

- Otwarte zadania aktywnego milestone'u i ich status w Projekcie.
- Przekazania pracy: komentarze „Agent handoff” w issue lub PR (najnowszy obowiązuje, jeśli nowsze commity/komentarze
  go nie podważają).
- Decyzje długoterminowe: `docs/adr/`. Research i źródła: `docs/research/`.
- Wzorce R1a/R1b (ręczne wyliczenia, punkt odniesienia dla silnika): `docs/fixtures/`; pliki projektów
  `fixtures/projects/`; zatwierdzone wyniki złote `fixtures/golden/` (procedura akceptacji w
  `docs/fixtures/README.md`).
- Pozycje katalogu bez potwierdzenia producenta: issue z etykietą `needs-verification` (lista także w
  `fixtures/golden/katalog/niezweryfikowane.txt`).
