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
| **GTV** | ECHC PRESTIGE ZM-ECHC09BEO/08BEO/07BEO, z prowadnikiem H0 i wkrętami w komplecie. H45 PRESTIGE PK-0-H45 dla drewnianych skrzynek: dobór długości, luz po bokach, szerokość skrzynki i limit prowadnic. |
| **Häfele** | Minifix 15 bez kołnierza 262.26.032–035, dobierany do grubości płyty, i trzpień M200 B34 262.28.624. Lista części i wiercenia w płaszczyźnie i w czole. |
| **Sevroll** | Gemini 18 jako osobny system drzwi przesuwnych. Wariant [Focus II C](fixtures/sevroll-gemini-focus-ii.md) podaje wymiary, konkretne wózki, tory, profile i opis gniazd. Strefę torów i kwestie do potwierdzenia przed zamówieniem śledzi [#43](https://github.com/adekpp/konfigurator-mebli/issues/43). |

Źródła: [Blum zawiasy](https://publications.blum.com/2024/catalogue/pl/77/),
[Blum TANDEMBOX antaro](https://www.blum.com/pl/pl/products/boxsystems/tandembox-antaro/assembly/),
[GTV ECHC](https://assets.gtv.com.pl/assets/attachments/karta_techniczna/Karta_techniczna_2020_12-13.pdf#page=2),
[GTV H45 PRESTIGE](https://gtv.com.pl/produkt/PK-0-H45-500/),
[Häfele Minifix 15](https://files.hafele.co.uk/CatalogFiles/www/23T7-13.pdf).

Obsługiwane konfiguracje zawiasów używają płyty wiórowej lub MDF o grubości 16–18 mm. Katalog Blum podaje
też dane dla 19 mm przy krawędzi zaokrąglonej R1. Rozszerzenie wymaga uwzględnienia wykończenia krawędzi
i sprawdzenia szczelin. Karta GTV ECHC podaje zakres 16–18 mm. Dane mocowań i masy ruchomej części szuflady
pozostają w [#94](https://github.com/adekpp/konfigurator-mebli/issues/94),
[#109](https://github.com/adekpp/konfigurator-mebli/issues/109) i [#110](https://github.com/adekpp/konfigurator-mebli/issues/110).
Próbę warsztatową Minifix opisuje [#111](https://github.com/adekpp/konfigurator-mebli/issues/111).

Na liście **Okucia** przy wybranych pozycjach można otworzyć model 3D i obejrzeć kształt części z różnych stron.
Modele poglądowe obejmują konfirmat, mimośrody Minifix i trzpienie M200, kołek drewniany, zawiasy Blum CLIP top
BLUMOTION i GTV ECHC, prowadnik Blum 173L6100 oraz pary prowadnic GTV H45 i Blum 578M w położeniu
częściowo wysuniętym. Kształty wykonano na podstawie cech widocznych w dokumentacji. Wymiary montażu i wiercenia
podają karty właściwych okuć i dokumentacja projektu. [GTV konfirmat 7×50](https://gtv.com.pl/en/produkt/WK-CF0750-01/)
· [Häfele M200 i Minifix](https://hafelethailand.com/wp-content/uploads/2026/06/OHA-2026.pdf#page=10)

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
