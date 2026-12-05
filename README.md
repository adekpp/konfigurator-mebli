# Konfigurator mebli

W przeglądarce zaprojektujesz szafę, regał, komodę lub szafkę RTV i pobierzesz dokumentację do wykonania mebla.
W dokumentacji znajdziesz między innymi

- model 3D z otwieraniem drzwi i przesuwaniem skrzydeł,
- listę formatek dla hurtowni (wymiar gotowy i do cięcia, obrzeża na każdej krawędzi, kierunek słojów),
- listę okuć (zawiasy, prowadnice, złącza, drążki, systemy drzwi przesuwnych),
- karty wierceń i szablony do wydruku w skali 1:1,
- instrukcję montażu krok po kroku z listą narzędzi.

Wymiary, materiały i okucia opierają się na dokumentacji producentów (Egger, Kronospan, Blum, Hettich, GTV,
Sevroll, Laguna i in.) — źródła są w `docs/research/`.

## Stan

W kroku „Wymiary i korpus” wybierz wzorzec z listy. R1a i R1b to szafy przesuwne z dwoma lub trzema skrzydłami.
R2 ma oddzielne korpusy i nadstawki, R3 drzwi uchylne, a R4 wspólne drzwi przed zabudową wnęki.
R5 to otwarty regał, R6 komoda z czterema szufladami, a R7 szafka RTV z otwartą komorą pośrodku.
Możesz zmienić wymiary, układ wnętrza, fronty i materiały. Projekt zapisuje się automatycznie w przeglądarce.
[Ręczne obliczenia dla wzorców](docs/fixtures/README.md)

Po wybraniu wzorca podaj wymiary i kliknij **Urządź wnętrze**. Wybierz komorę na rysunku, żeby dodać wyposażenie,
następnie **Wybierz wygląd**, żeby dopasować osobno dekor korpusu i frontów w podglądzie 3D.
Kliknięcie drzwi lub szuflady w podglądzie 3D porusza tym elementem. Przycisk **Ukryj drzwi** odsłania wnętrze szafy.
Przycisk **Sprawdź projekt** pokazuje problemy i dostępne poprawki. Parametry złączy, pleców i sposobu składania
znajdziesz w sekcji **Ustawienia konstrukcji i montażu**.

W kroku „Wymiary i korpus” wybierz **Dodaj nadstawkę** i podaj jej wysokość. Dla szafy 2200 mm i nadstawki 400 mm
możesz zachować 2200 mm łącznie albo powiększyć szafę do 2600 mm. W kroku „Wnętrze” kliknij komorę u góry lub na dole
tego samego rysunku. Przycisk **Usuń nadstawkę** znajdziesz obok przycisku dodawania. **Cofnij** przywraca ją razem z wyposażeniem.

W kroku „Wnętrze” zaznacz komorę i wybierz obszar frontu, stronę zawiasów, osadzenie oraz system Blum albo GTV. W profilu hurtowni możesz zlecić wiercenie puszek. [Wymiary i okucia R3](docs/fixtures/R3.md)
Wybierz R4 lub **Dopasuj tę szafę do wnęki**, aby wprowadzić pomiary ścian i przeszkody. Korpusy, maskownice do trasowania oraz wspólne drzwi ze specyfikacją mocowań przechodzą do paczki produkcyjnej. [Ręczne wyliczenie R4](docs/fixtures/R4.md)
W inspektorze komory dodasz szuflady wewnętrzne i wybierzesz prowadnice GTV H45 albo stalowe boki Blum TANDEMBOX
antaro M/K. Lista zakupów podaje elementy wybranej konstrukcji, a karty wiercenia i instrukcja wskazują jej mocowania.
W kroku „Eksport” wybierz materiał i numer arkusza, aby obejrzeć orientacyjny rozkrój. Możesz tam także
pobrać listę formatek w CSV lub XLSX i wydrukować etykiety PDF dla poszczególnych sztuk.
Etykiety konfiguratora, np. `SZ1-BL` dla lewego boku szafy, łączą listę formatek z naklejkami, kartami wierceń
i instrukcją montażu. [Znaczenie skrótów](docs/glossary.md#korpus-i-formatki)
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
W zestawieniu `formatki.xlsx` płyty na fronty są w osobnych arkuszach. Możesz także pobrać osobno
listę korpusu z wnętrzem lub listę płyt na fronty. Jeśli wykonawca drzwi dostarcza wypełnienia,
pomiń je przy zamawianiu płyt. Dla Gemini 18 uzgodnij wykonanie gniazd pod dolne wózki.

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
- [`DESIGN.md`](DESIGN.md) — nawigacja, kolorystyka i podgląd materiałów
- [`docs/research/`](docs/research/) — research: konfiguratory, materiały, złącza, okucia (z URL-ami źródeł)
- [`docs/glossary.md`](docs/glossary.md) — słownik pojęć PL ↔ EN
- [`CLAUDE.md`](CLAUDE.md) — zasady pracy w repozytorium

> Uwaga: wartości katalogu oznaczone jako niezweryfikowane trzeba sprawdzić u producenta przed zamówieniem.
> Aplikacja pokazuje je wyraźnie w ostrzeżeniach i w paczce eksportu.
