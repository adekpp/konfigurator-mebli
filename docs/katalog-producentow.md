# Katalog producentów

Konfigurator dobiera konkretne warianty materiałów i okuć dla polskiego rynku. Pozycję identyfikują producent,
seria i kod dekoru lub numer katalogowy. Wymiary formatek, lista zakupów i wiercenia korzystają z wariantów
obsługiwanych przez silnik i zapisanych w projekcie. Katalog producenta jest punktem odniesienia do doboru kolejnych
wariantów.

## Płyty i fronty

| Zastosowanie | Obsługiwany materiał i zamówienie |
|---|---|
| Korpus i półki | **EGGER Eurodekor** U708 ST9 oraz H1145 ST10, **Pfleiderer DecoBoard P2** U11027 SD 18 mm. Wymiary nominalne, dekor i kierunek cięcia identyfikują formatkę. |
| Gładkie fronty cięte z płyty | **EGGER PerfectSense Premium Matt** U999 PM/ST9 z obrzeżem ABS U999 PM 23 × 1 mm. Wariant 18 mm mieści się w zakresie modelowanych zawiasów, a 19 mm sprawdzono w konfiguracji zewnętrznych frontów szuflad. |
| Plecy i istniejące projekty | Pozycje **Kronospan** pozostają w katalogu. Zmiana oznaczeń w ofercie producenta wymaga sprawdzenia produktu, wymiaru i obrzeża przed dopisaniem nowego wariantu. |

Źródła materiałów: [dekory EGGER](https://www.egger.com/pl/meble-i-aranzacja-wnetrz/dekory/U708_9?country=PL),
[EGGER PerfectSense](https://www.egger.com/pl/meble-i-aranzacja-wnetrz/kolekcja-materialow-dekoracyjnych/rozwiazania-produktowe/portfolio-perfectsense?country=PL),
[oferta Pfleiderer w Polsce](https://www.pfleiderer.com/file_pim/Werbemittel/ekolekcja-xpress-dst-programm-magazynowy-i-szybkiej-dostawy--im0041366.pdf#page=7),
[karta DecoBoard P2](https://www.pfleiderer.com/file_pim/Dokumente/dane-techniczne-decoboard-p2-im0039484.pdf).
Karty i dodatkowe źródła każdego wariantu są w `src/catalog/data/boards.json` i `edgeBands.json`.

W kroku **Materiały** korpus i fronty mogą mieć osobne dekor i obrzeże. Paczka produkcyjna ma oddzielne listy
cięcia formatek korpusu oraz frontów z kodem materiału, grubością i obrzeżami. Przy systemie przesuwnym dostępne
wypełnienia i wykończenie krawędzi wynikają z reguł wybranego systemu.

Gotowy front na wymiar ma własne granice wymiarów i warianty obróbki. Osobną ścieżkę zamawiania takich frontów
opisuje [#135](https://github.com/adekpp/konfigurator-mebli/issues/135). Pierwszym kandydatem jest **RESTOL**,
który publikuje [katalog modeli i tabelę dopuszczalnych wymiarów](https://sklep.restol.com.pl/pl/i/Informacje-techniczne/28).

## Okucia

| Producent | Obsługiwane rodziny i dane wyjściowe |
|---|---|
| **Blum** | CLIP top BLUMOTION 110° 71B3550/3650/3750, prowadnik 173L6100 i wkręty 609. Dobór wariantu, liczby zawiasów, rozmieszczenie puszek i prowadników. TANDEMBOX antaro M/K z BLUMOTION 30 kg i rodziną prowadnic 578: długości w obsługiwanej tabeli, dobór boków i mocowań oraz wymiary dna i tyłu. |
| **Hettich** | Przykręcane zawiasy Sensys 8645i 110° Silent System TH 52 × 5,5 mm. Artykuły 9071205 dla drzwi nakładanych, 9071206 dla drzwi mocowanych do wspólnej przegrody i 9071207 dla drzwi wpuszczanych. Puszka Ø35 mm i prowadnik 9071575. [Tabela wariantów Sensys](https://shop.hettich.com/pl_PL/bp/variant2264278396136) · [Prowadnik 9071575](https://shop.hettich.com/pl_PL/p/9071575) |
| **GTV** | ECHC PRESTIGE ZM-ECHC09BEO/08BEO/07BEO z prowadnikiem H0 i wkrętami w komplecie. Prowadnice H45 PRESTIGE PK-0-H45 dla drewnianych skrzynek. W wyposażeniu szaf są wysuwana półka na buty i spodniarka ELITE 80 oraz windy 60/83 i 83/115. Uchwyty RAY dla drzwi uchylnych są dostępne w rozstawach 128, 192 i 320 mm. Wariant 128 ma czarne wykończenie i jasny grafit, dłuższe warianty są czarne. [RAY 128 grafit](https://gtv.com.pl/produkt/UZ-RAY-128-25/) · [RAY 192](https://gtv.com.pl/produkt/UZ-RAY-192-20M/) · [RAY 320](https://gtv.com.pl/produkt/UZ-RAY-320-20M/) |
| **Häfele** | Minifix 15 bez kołnierza 262.26.032–035, dobierany do grubości płyty, i trzpień M200 B34 262.28.624. Lista części i wiercenia w płaszczyźnie i w czole. |
| **Sevroll** | Gemini 18 jako osobny system drzwi przesuwnych. Wariant [Focus II C](fixtures/sevroll-gemini-focus-ii.md) podaje wymiary, konkretne wózki, tory, profile i opis gniazd. Strefę torów i kwestie do potwierdzenia przed zamówieniem śledzi [#43](https://github.com/adekpp/konfigurator-mebli/issues/43). |

Źródła: [Blum zawiasy](https://publications.blum.com/2024/catalogue/pl/77/),
[Blum TANDEMBOX antaro](https://www.blum.com/pl/pl/products/boxsystems/tandembox-antaro/assembly/),
[GTV ECHC](https://assets.gtv.com.pl/assets/attachments/karta_techniczna/Karta_techniczna_2020_12-13.pdf#page=2),
[GTV H45 PRESTIGE](https://gtv.com.pl/produkt/PK-0-H45-500/),
[Häfele Minifix 15](https://files.hafele.co.uk/CatalogFiles/www/23T7-13.pdf).

Dobór zawiasów uwzględnia rzeczywistą grubość, szczeliny, rozmiar i masę frontu. Katalog Blum podaje dane dla
19 mm przy krawędzi zaokrąglonej R1, karta GTV ECHC podaje zakres 16–18 mm, a karty Sensys obejmują 15–24 mm.
Wersja Sensys wdrożona w aplikacji obejmuje fronty 16–19 mm i szerokość do 600 mm z tabeli doboru. Puszka ma
12,8 mm głębokości, a rysunek TH 52 przewiduje otwór głęboki na 12,9 mm. [Karta TH 52](https://shop.hettich.com/pl_PL/p/9071205)

Dane mocowań i masy ruchomej części szuflady pozostają w [#94](https://github.com/adekpp/konfigurator-mebli/issues/94),
[#109](https://github.com/adekpp/konfigurator-mebli/issues/109) i [#110](https://github.com/adekpp/konfigurator-mebli/issues/110).
Próbę warsztatową Minifix opisuje [#111](https://github.com/adekpp/konfigurator-mebli/issues/111).

### Modele 3D i pliki od producentów

Na liście **Okucia** przy wybranych pozycjach można obrócić model 3D. Aplikacja używa własnych modeli poglądowych
opracowanych na podstawie dokumentacji. Karty okuć i dokumentacja projektu opisują właściwe wymiary montażu i wiercenia.

W podglądzie mebla **3D → Pokaż okucia** pokazuje zamontowane zawiasy Blum CLIP top, Hettich Sensys i GTV ECHC,
prowadnice Blum TANDEMBOX antaro i GTV H45 oraz dostępne z lica mimośrody Minifix 15. Otwórz drzwi lub wysuń szufladę,
aby odsłonić części znajdujące się pomiędzy płytami. Na liście **Okucia** można przybliżyć m.in. Häfele Minifix 15, trzpień M200
oraz dolny wózek WD18C HI-TEC i górny prowadnik Focus dla Sevroll Gemini 18 Focus II C. [Montaż i części Focus II C](fixtures/sevroll-gemini-focus-ii.md)

| Producent | Gdzie znaleźć oryginalne pliki i dokumentację |
|---|---|
| **Blum** | Pojedyncze części i zestawy w [serwisie danych CAD/CAM](https://www.blum.com/pl/pl/services/industrial-production/cad-cam-dataservice/). Warunki przy pobieraniu danych ograniczają ich dalsze przekazywanie i edycję. |
| **Hettich** | Zakładka **Hettich CAD** na karcie konkretnego artykułu oraz [biblioteka pakietów CAD](https://www.hettich.com/pl-pl/serwis/hettich-cad/pliki-cad-do-pobrania), m.in. STEP, IGES i rysunki 2D. |
| **GTV** | Przykładowe STEP i OBJ przy [zawiasie ECHC](https://gtv.com.pl/produkt/ZM-ECHC09BEO/) i [prowadnicy H45](https://gtv.com.pl/produkt/PK-0-H45-500/). Pobranie wymaga formularza. Zasady publicznego udostępniania i zmian geometrii określa [regulamin brył 3D](https://gtv.com.pl/regulamin-korzystania-z-bryl-trojwymiarowych/). |
| **Häfele** | [Modele i rysunki CAD/CAM](https://www.haefele.at/de/info/service/403/) przy artykułach. [Warunki Häfele Austria, §10](https://www.haefele.at/de/info/agb/746/) opisują wykorzystanie CAD w związku z wyrobami i zgodę potrzebną do publikacji. [Rysunek Minifix 15](https://files.hafele.co.uk/CatalogFiles/www/23T7-13.pdf) |
| **Rejs** | Biblioteka [modeli 3D](https://www.rejs.eu/pl/modele-3d/) i pliki przy konkretnych produktach, m.in. SKP, OBJ, FBX i STL dla akcesoriów garderoby. |
| **Sevroll** | Publiczne [instrukcje i katalogi techniczne](https://sevroll.com/pl/materialy-do-pobrania/). Modele 3D są dostępne po zalogowaniu w strefie partnerów. |
| **GRASS** | [TEC Centre CAD](https://www.grass.eu/en/tec-center/cad-data/) kieruje do biblioteki iFurn i zestawów ZIP ze STEP m.in. dla Dynapro i Tiomos. |

Pliki producentów pozostają w ich serwisach. Publikacja oryginalnych brył w konfiguratorze wymaga potwierdzenia
praw do wykorzystania i dystrybucji dla konkretnego źródła.

### Warianty do dalszej integracji

| Rodzina i pierwszy wariant | Dane do sprawdzenia w silniku zamówienia |
|---|---|
| **Blum LEGRABOX M**, wewnętrzna 500 mm, prowadnice 750.5001S (40 kg) i boki 770M5002S | Wymiary dna i tyłu, zgodność frontu wewnętrznego, odmiany mocowań i rozróżnienie wysokości tyłu. [Katalog, s. 204–205](https://publications.blum.com/2024/catalogue/pl/204/) · [Dalsza weryfikacja #48](https://github.com/adekpp/konfigurator-mebli/issues/48) |
| **Hettich Quadro V6 Silent System**, para 9269757, 500 mm, EB 23, 30 kg | Wymaga 513 mm głębokości korpusu. Do opracowania skrzynka dla wersji nasuwanej, zatrzaski oraz mocowanie prowadnic. [Karta pary 9269757](https://shop.hettich.com/pl_PL/Systemy-prowadnic/Ukryte-prowadnice/Prowadnice-Quadro/Quadro-V6/Quadro-V6-z-Silent-System%2C-500-mm%2C-lewe-i-prawe/p/9269757) |
| **GTV AXIS PRO**, niski zestaw A 500 mm PB-AXISPRO-KPL500A2 | Rysunki dla wybranego kompletu i mocowań frontu, obliczanie dna i tyłu oraz jawny wariant frontu wewnętrznego. [Karta zestawu](https://gtv.com.pl/produkt/PB-AXISPRO-KPL500A2/) · [Dalsza weryfikacja #45](https://github.com/adekpp/konfigurator-mebli/issues/45) |
| **Häfele Slido F-Line42 50A**, zestaw 400.51.532 do dwóch nakładanych skrzydeł ze stoperami | Skrzydła 16–22 mm i 20–50 kg. Górna szyna jezdna i dolna prowadząca są zamawiane oddzielnie. Do opracowania geometria zabudowy nakładanej, przyłącza torów i wariant ze stoperami. [Karta rodziny i rysunki](https://www.haefele.at/de/produkt/schiebetuerbeschlag-haefele-slido-f-line42-50a-garnitur/P-01499063/) |
| **Rejs Variant Multi L-480**, stelaż na spodnie 600 czarny WE29.0645.01.061 i system jezdny WE29.0649.01.061 | Zakres światła 564–568 mm i głębokość wewnętrzna min. 510 mm. Do potwierdzenia obciążenie zestawu oraz ujęcie wkrętów i prześwitu przy otwartych drzwiach. [Karta i modele](https://www.rejs.eu/pl/produkty/szuflada-na-spodnie-l-480-linia-variant-multi/) · [Indeksy, s. 7](https://api.rejs.eu/uploads/MULTI_garderoba_165827aedb.pdf#page=7) · [Montaż i głębokość, s. 2](https://api.rejs.eu/uploads/instrukcja_monta_u_gardroba_multi_2021_1_2_fae1edcfc4.pdf#page=2) |
| **Rejs Easy** TI22.0003.14.055, czarny | Potwierdzony rozstaw 160 mm i obrys 192 × 8 × 27,5 mm. Przed dobraniem montażu do danej grubości frontu trzeba potwierdzić parametry dołączonych śrub i głębokość gwintu. [Karta rodziny i indeks](https://www.rejs.eu/pl/produkty/uchwyt-meblowy-przykrecany-easy/) · [Rysunek](https://api.rejs.eu/uploads/easy_97d43a489b.png) |
| **Sevroll Gemini 18**, profil ramkowy L24 Slim Line dla płyty 18 mm | Instrukcja przypisuje dolny wózek WD18C HI-TEC, wózek prowadzący Focus i kątownik MINI. Przed dodaniem wariantu zamówienia wymagane są sprawdzenie bieżących indeksów profili i długości cięcia dla wybranej kombinacji. [Instrukcja Slim Line i Secret Line](https://www.sevroll.com/pl-PL/Product/Asset/9e9b9363-353c-4009-9cdb-9c3c99d960fc.pdf) |
| **GRASS Dynapro 40 kg Soft-close EB 21**, para 500 mm F130107820 z zestawem 2D F134117193 | Skrzynka o długości 490 mm oraz osobne głębokości dla frontu zewnętrznego i wewnętrznego. Do wdrożenia obróbka skrzynki, mocowanie zestawu i ruch prowadnic. [Dobór, s. 12](https://mediacenter.grass.eu/Produktkataloge/Dynapro/PL/12/) · [Planowanie, s. 13](https://mediacenter.grass.eu/Produktkataloge/Dynapro/PL/13/) |

Dalszą integrację śledzą [prowadnice Hettich Quadro i GRASS Dynapro #153](https://github.com/adekpp/konfigurator-mebli/issues/153)
oraz [stelaż REJS Variant Multi #154](https://github.com/adekpp/konfigurator-mebli/issues/154).

## Dodawanie wariantu

1. Powiązać kod, wykończenie i wymiary nominalne z kartą produktu i ofertą właściwą dla rynku. Zachować identyfikatory
   użyte w zapisanych projektach i wprowadzać nowe identyfikatory dla różnych produktów.
2. Sprawdzić dane używane w obliczeniach. Dla płyty są to m.in. format, grubość, masa, kierunek dekoru,
   zgodność obrzeża i moduł sprężystości przy półkach. Dla okuć są to skład zestawu, wymiary i tolerancje
   montażu, szczeliny, otwory, wymagane mocowania oraz zakres obciążenia.
3. Opisać pochodzenie każdej liczby i to, co użytkownik powinien potwierdzić. `verified: false` pozostaje,
   gdy karta potwierdza nominalny produkt, a w obliczeniach wciąż używana jest np. szacowana masa lub grubość
   partii. Dla płyt pozostają [#76](https://github.com/adekpp/konfigurator-mebli/issues/76) i
   [#136](https://github.com/adekpp/konfigurator-mebli/issues/136).
4. Sprawdzić przypadek poprawny i graniczny w podglądzie oraz w dokumentach zamówienia i montażu.
