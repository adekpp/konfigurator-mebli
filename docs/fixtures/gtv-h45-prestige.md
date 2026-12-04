# Szuflada wewnętrzna na GTV H45 PRESTIGE

## Wariant prowadnicy

Konfigurator dobiera ocynkowaną, boczną prowadnicę kulkową GTV H45 **PRESTIGE**, z pełnym wysuwem.
W zestawie detalicznym są dwie prowadnice. Wkręty trzeba dobrać osobno. Producent podaje maksymalne obciążenie
prowadnic 35 kg i wymaga, aby zewnętrzna szerokość szuflady nie przekraczała długości nominalnej prowadnicy.
Nośność kompletnej drewnianej skrzynki zależy też od dna i połączeń.
[GTV, opis i dane zestawu PK-0-H45-450](https://gtv.com.pl/produkt/PK-0-H45-450/)

Zakres obsługiwany w projekcie obejmuje osiem zestawów wymienionych poniżej. Każdy kod prowadzi do karty
konkretnej długości. W karcie zbiorczej oznaczenia znajdują się na stronie drukowanej 146 (pierwszej stronie PDF).
[GTV, karta techniczna PRESTIGE, s. 146–147](https://assets.gtv.com.pl/assets/attachments/karta_techniczna/Karta_techniczna_2020_148-149.pdf)

| NL [mm] | Kod GTV dla pary |
|---:|---|
| 250 | [PK-0-H45-250](https://gtv.com.pl/produkt/PK-0-H45-250/) |
| 300 | [PK-0-H45-300](https://gtv.com.pl/produkt/PK-0-H45-300/) |
| 350 | [PK-0-H45-350](https://gtv.com.pl/produkt/PK-0-H45-350/) |
| 400 | [PK-0-H45-400](https://gtv.com.pl/produkt/PK-0-H45-400/) |
| 450 | [PK-0-H45-450](https://gtv.com.pl/produkt/PK-0-H45-450/) |
| 500 | [PK-0-H45-500](https://gtv.com.pl/produkt/PK-0-H45-500/) |
| 550 | [PK-0-H45-550](https://gtv.com.pl/produkt/PK-0-H45-550/) |
| 600 | [PK-0-H45-600](https://gtv.com.pl/produkt/PK-0-H45-600/) |

## Odczyt rysunku producenta

- `LW` to światło pomiędzy pionowymi płaszczyznami mocowania prowadnic. W szafie z dystansami mierzy się je między gotowymi powierzchniami tych dystansów.
- Na każdą stronę przypada 12,7 ± 0,2 mm. Nominalna szerokość zewnętrzna skrzynki to `SKW = LW − 25,4`. Rysunek przekroju podaje wysokość profilu 44,5 mm.
- Głębokość skrzynki `SKL` jest równa `NL`. Rysunek szuflady wewnętrznej z **osobną maskownicą** grubości X podaje głębokość montażową `NL + X + 3`. Krawędź skrzynki leży wtedy o X za licem maskownicy, a pierwszy punkt mocowania w korpusie o 37 + X od lica.
- Rozstawy otworów dla obu części prowadnicy są narysowane oddzielnie dla poszczególnych NL. Podane średnice dotyczą otworów w metalu. Karta i opis wybranego zestawu nie określają średnicy, głębokości ani liczby otworów pilotujących dla konkretnej płyty i wkrętu. Montujący dobiera wkręty do podłoża, sprawdza ich długość i przenosi punkty z zakupionych prowadnic.

[GTV, karta techniczna PRESTIGE, s. 147 (druga strona PDF)](https://assets.gtv.com.pl/assets/attachments/karta_techniczna/Karta_techniczna_2020_148-149.pdf#page=2)

## Konstrukcja w konfiguratorze

Jedna szuflada ma pięć formatek. Boki długości NL obejmują czoło i tył, które mają jednakową szerokość.
Czoło jest zarazem przednią ścianą skrzynki. Głębokość dostępna dla skrzynki jest mierzona od tego czoła,
po odjęciu strefy drzwi i luzu na ich ruch. Z tyłu zostawiamy 10 mm zapasu konstrukcyjnego. Przy wyborze
automatycznym używamy najdłuższej obsługiwanej prowadnicy, która mieści się w tej głębokości.
W zabudowie pozostawiamy 3 mm pod dnem na ruch i 35 mm nad czołem na chwyt. Czysty wzór katalogu przyjmuje
wysokość **po odjęciu dolnych 3 mm**. Od tej wysokości odejmuje 35 mm i rzeczywistą grubość dna.
Wysokość boku w gotowym meblu wynosi więc `miejsce w komorze − 3 − 35 − tHDF`. W projekcie cały profil prowadnicy ma mieścić się na boku.
Przybijane od spodu dno HDF cofamy o 1 mm z każdego boku.
[Założenia konstrukcyjne projektu, sekcja „Szuflady”](../plan-wdrozenia.md)

Do obliczenia szerokości czoła i tyłu odejmujemy od nominalnej SKW dwie **rzeczywiste** grubości boku.
Wybieramy najbliższy wymiar z siatki hurtowni, który spełnia ograniczenie SKW ≤ NL. Z szerokości ciętych
elementów wyznaczamy rzeczywistą SKW i sprawdzamy luz po obu stronach wycentrowanej skrzynki. Jeżeli żaden
wymiar z siatki nie zapewni luzu 12,5–12,9 mm, wybrany układ wymaga dokładniejszego cięcia lub zmiany światła.
W produkcji trzeba zmierzyć gotową skrzynkę i światło między prowadnicami. Tolerancja dostawy ±1 mm sama w sobie
nie gwarantuje pasowania. Wymiar płyt i położenie dystansów trzeba skontrolować przed mocowaniem prowadnic.
[Konwencja geometrii i zaokrąglania](../adr/0003-konwencje-geometrii-i-liczb.md)

## Przykłady liczone ręcznie

Dla wejściowej wysokości wzoru 160 mm (miejsce w komorze 163 mm) i dna HDF 3 mm wysokość boku wynosi 122 mm.

| LW [mm] | Głębokość [mm] | Grubość boku [mm] | Krok cięcia [mm] | NL | Czoło = tył [mm] | Gotowa SKW [mm] | Luz z jednej strony [mm] | Dno [mm] |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 450 | 460 | 18 | 0,1 | 450 | 388,6 | 424,6 | 12,7 | 422,6 × 448 |
| 450 | 510 | 18 | 1 | 500 | 389 | 425 | 12,5 | 423 × 498 |
| 450 | 510 | 18,6 | 1 | 500 | 387 | 424,2 | 12,9 | 422 × 498 |
| 449,9 | 510 | 18 | 1 | 500 | żaden | — | 12,45 lub 12,95 | — |

## Szuflada zamontowana w komorze

W silniku gotowa szuflada zaczyna się 3 mm nad dolną granicą przydzielonego miejsca. Prowadnice opierają się na bokach korpusu lub pełnej przegrodzie. Wirtualna granica komory nie przenosi obciążenia. Zasłoniętą część otwarcia można ominąć, składając dystans z pełnych warstw płyty korpusu po właściwej stronie. Dystans ręczny jest jednakowy z lewej i prawej. Automatyczny może być różny.

Przykład kontrolny stanowi szafa 1050 × 2300 × 650 mm z pionową przegrodą 18 mm, dwoma skrzydłami Fiona i cokołem 100 mm. We wnętrzu za drzwiami pozostaje 552 mm głębokości. Z ośmiu wariantów dobieramy NL 500 mm. Przy miejscach o wysokościach 200 i 230 mm gotowe boki mają odpowiednio 159 i 189 mm. Pierwsze dno HDF rozpoczyna się na wysokości 121 mm, drugie na 321 mm. W wariancie ze światłem pierwszej kolumny 530 mm potrzebne są dwie warstwy dystansu 18 mm po prawej stronie. [Test rzeczywistej zabudowy](../../tests/engine/drawerInserts.test.ts)

Każdy sztywny narożnik skręcamy konfirmatami na podstawie katalogowego rozstawu i zlicowujemy łby. Oś prowadnicy wybieramy tak, by cały profil 44,5 mm znalazł się poza łbami konfirmatów. Gdy na boku nie ma odpowiedniego miejsca, silnik zgłasza zbyt małą wysokość. Dno przybijamy gwoździami 1,2 × 16 mm do wszystkich czterech ścianek, z rozstawem nieprzekraczającym 100 mm. Rozstaw połączeń i gwoździ to konstrukcja projektu opisana w zgłoszeniach #56 i #57.

Lista okuć obejmuje oddzielny komplet wkrętów do zamocowania prowadnic i ewentualnych warstw dystansu na jedną szufladę. Ich liczbę, łby i długość trzeba sprawdzić z zakupionymi prowadnicami, grubością podparcia i rozmieszczeniem okuć po drugiej stronie przegrody. Przed mocowaniem należy przyłożyć oba człony prowadnicy i przenieść pozycje z rzeczywistych otworów. [Weryfikacja mocowania w płycie, #94](https://github.com/adekpp/konfigurator-mebli/issues/94)
