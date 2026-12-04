# Konfigurator mebli

Parametryczny konfigurator mebli na wymiar dla majsterkowiczów (rynek polski). Projektujesz szafę, regał
lub komodę w przeglądarce, a aplikacja przygotowuje wszystko, czego potrzeba do wykonania mebla:

- model 3D z otwieraniem drzwi i przesuwaniem skrzydeł,
- listę formatek dla hurtowni (wymiar gotowy i do cięcia, obrzeża na każdej krawędzi, kierunek słojów),
- listę okuć (zawiasy, prowadnice, złącza, drążki, systemy drzwi przesuwnych),
- karty wierceń i szablony do wydruku w skali 1:1,
- instrukcję montażu krok po kroku z listą narzędzi.

Wymiary, materiały i okucia opierają się na dokumentacji producentów (Egger, Kronospan, Blum, Hettich, GTV,
Sevroll, Laguna i in.) — źródła są w `docs/research/`.

## Stan

Po uruchomieniu wybierz szafę R1a (dwa skrzydła) lub R1b (trzy skrzydła). Możesz zmienić wymiary,
układ wnętrza, drzwi i materiały. Projekt zapisuje się automatycznie w przeglądarce.
Wzorzec R3 ma drzwi uchylne. W kroku „Wnętrze” zaznacz komorę i wybierz obszar frontu, stronę zawiasów, osadzenie oraz system Blum albo GTV. W profilu hurtowni możesz zlecić wiercenie puszek. [Wymiary i okucia R3](docs/fixtures/R3.md)
Wybierz R4 lub **Dopasuj tę szafę do wnęki**, aby wprowadzić pomiary ścian i przeszkody. Korpusy, maskownice do trasowania oraz wspólne drzwi ze specyfikacją mocowań przechodzą do paczki produkcyjnej. [Ręczne wyliczenie R4](docs/fixtures/R4.md)
W inspektorze komory dodasz szuflady wewnętrzne i wybierzesz prowadnice GTV H45 albo stalowe boki Blum TANDEMBOX
antaro M/K. Lista zakupów podaje elementy wybranej konstrukcji, a karty wiercenia i instrukcja wskazują jej mocowania.
W kroku „Eksport” wybierz materiał i numer arkusza, aby obejrzeć orientacyjny rozkrój. Możesz tam także
pobrać listę formatek w CSV lub XLSX i wydrukować etykiety PDF dla poszczególnych sztuk.
W kroku „Okucia” sprawdzisz ilości potrzebne do zamówienia. Listę okuć pobierzesz w CSV i XLSX
zarówno z tego kroku, jak i z „Eksportu”. Każda pozycja ma oznaczenie stanu weryfikacji.
W krokach „Drzwi przesuwne” i „Eksport” pobierzesz zamówienie drzwi na wymiar (PDF lub CSV).
Do samodzielnego złożenia drzwi służy arkusz XLSX z wymiarami wypełnień i planem cięcia profili oraz torów.
Rozkrój i lista zakupowa uwzględniają ten sam rzaz. Przed cięciem aluminium potwierdź jego wartość dla używanej piły.
W sekcji „Wiercenie” kroku „Eksport” pobierzesz karty wierceń oraz szablony PDF dla jednej formatki lub całego projektu.
Szablon A4 drukuj w rzeczywistym rozmiarze (100%). Przed przeniesieniem otworów zmierz oba boki kwadratu
kontrolnego (50 mm) i podziałkę (100 mm).

Przycisk „Pobierz paczkę ZIP” w kroku „Eksport” zbiera dokumenty dla wszystkich mebli w projekcie.
Zacznij od `00_PRZECZYTAJ_MNIE.txt`. Wskazuje, które pliki przekazać hurtowni, a które zabrać do warsztatu,
oraz wymienia dane wymagające potwierdzenia. W `07_projekt/` znajdziesz podgląd PNG i plik do ponownej edycji.

W tym samym kroku przycisk „Pobierz instrukcję montażu PDF” przygotowuje instrukcję A4 z wykazem części,
okuć i narzędzi oraz ilustracją każdej czynności. Instrukcja trafia też do folderu `06_montaz/` w ZIP.
Jeśli podany sufit jest za niski na obrót korpusu, aplikacja pokazuje przyczynę przy przycisku PDF
i w pliku `00_PRZECZYTAJ_MNIE.txt`. Pozostałe dokumenty poprawnego projektu można wtedy pobrać w ZIP.

Bieżący stan i plan: [`docs/PROJECT_STATE.md`](docs/PROJECT_STATE.md), [`docs/plan-wdrozenia.md`](docs/plan-wdrozenia.md).

## Uruchomienie

Wymagania: Node 26, pnpm 10.

```
pnpm install
pnpm dev
```

## Dokumentacja

- [`docs/plan-wdrozenia.md`](docs/plan-wdrozenia.md) — plan, architektura, kamienie milowe
- [`docs/adr/`](docs/adr/) — decyzje architektoniczne
- [`docs/research/`](docs/research/) — research: konfiguratory, materiały, złącza, okucia (z URL-ami źródeł)
- [`docs/glossary.md`](docs/glossary.md) — słownik pojęć PL ↔ EN
- [`CLAUDE.md`](CLAUDE.md) — zasady pracy w repozytorium

> Uwaga: wartości katalogu oznaczone jako niezweryfikowane trzeba sprawdzić u producenta przed zamówieniem.
> Aplikacja pokazuje je wyraźnie w ostrzeżeniach i w paczce eksportu.
