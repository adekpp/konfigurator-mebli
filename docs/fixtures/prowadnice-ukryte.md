# Szuflady drewniane na prowadnicach ukrytych

W kroku **Wnętrze** otwórz komorę, dodaj szufladę i wybierz **System szuflad**. Wspólna konstrukcja ma boki,
czoło, podniesiony tył i pełne dno między ściankami. Pod dnem zostaje prześwit na prowadnice. Po zamocowaniu
prowadnic skrzynka wsuwa się od przodu i blokuje w nich dwoma zatrzaskami. W podglądzie **3D → Pokaż okucia**
można obejrzeć ruch prowadnic razem z wysuwaną szufladą.

| System | Pary w katalogu | Zatrzaski i obciążenie |
| --- | --- | --- |
| **Hettich Quadro V6 Silent System**, EB 23 | **9269755** (400 mm), **9269757** (500 mm) | **9144597** · 30 kg z ruchomą szufladą |
| **GRASS Dynapro Soft-close**, EB 21 | **F130107820** (500 mm) | Zestaw 2D **F134117193**, dwa przednie sprzęgła i dwa tylne adaptery · 40 kg z ruchomą szufladą |

[Hettich Quadro V6 400](https://shop.hettich.com/pl_PL/p/9269755) · [Quadro V6 500](https://shop.hettich.com/pl_PL/p/9269757) · [Zatrzaski 9144597](https://shop.hettich.com/pl_PL/p/9144597) · [GRASS Dynapro, katalog s. 12–13](https://mediacenter.grass.eu/Produktkataloge/Dynapro/PL/12/)

## Przykład kontrolny

Przyjmij **450 mm światła** pomiędzy płaszczyznami przykręcania prowadnic, **200 mm wysokości miejsca**,
cztery ścianki i dno o rzeczywistej grubości **16 mm**, długość prowadnic **500 mm** oraz wystarczającą głębokość
po odjęciu strefy drzwi. Przy dystansach montażowych światło mierzy się pomiędzy ich wewnętrznymi licami.

| Wielkość w mm | Hettich Quadro V6 | GRASS Dynapro |
| --- | ---: | ---: |
| Wewnętrzna szerokość skrzynki | 450 − 46 = **404** | 450 − 42 = **408** |
| Zewnętrzna szerokość skrzynki i luz na stronę | 404 + 32 = **436**, po **7** luzu | 408 + 32 = **440**, po **5** luzu |
| Długość obu boków | **500** | 500 − 10 = **490** |
| Wymiar dna, głębokość × szerokość | **468 × 404** | **458 × 408** |
| Prześwit od spodu dna do dolnej krawędzi boków | **12,5** | **10** |
| Minimalna dostępna głębokość pod wybraną długość | **513** | **503** z frontem nakładanym, **521** dla szuflady wewnętrznej |

Hettich podaje **LB − 46 mm** i maksymalną grubość boku 19 mm dla EB 23. GRASS dopuszcza luz do **1,5 mm**
w dół od **LWK − 42 mm** i maksymalną grubość boku 16 mm dla EB 21. Aplikacja używa płyty 16 mm w obu
wariantach. Jeżeli dokładność cięcia hurtowni pozwala uzyskać dany wymiar, karta podaje go wraz z limitami.
Prowadnice GRASS 500 mm wymagają skrzynki 490 mm. Aplikacja odróżnia tę długość od długości zamawianej prowadnicy.
[Hettich MTA 9 296 802 00, s. 1–2](https://webdata.drevotrust.cz/montazni_navody/hettich/Quadro%20V6/Montazni-navod_QV6_SFD_SiSy_EB23.pdf) · [GRASS Dynapro, planowanie s. 13](https://mediacenter.grass.eu/Produktkataloge/Dynapro/PL/13/) · [Test geometrii i montażu](../../tests/engine/undermountAssembly.test.ts)

## Przygotowanie i montaż

1. Zmierz światło i prześwit w gotowym korpusie. Dno skręć przez boki według kart. Dolne krawędzie podniesionego
   czoła i tyłu ustaw na wysokości spodu wpuszczonego dna.
2. W Quadro wywierć dwa **tylne gniazda Ø6 × 10 mm**, po 7 mm od wewnętrznego lica boku i 11 mm nad spodem dna.
   W Dynapro przyłóż adaptery do tylnego lica i przenieś osie wkrętów z zakupionych części. Dla obu wariantów
   położenie otworów zatrzasków przenieś z okucia według instrukcji. Sprawdź dobraną długość i ustawienie
   ogranicznika przed wierceniem od spodu, aby wkręty nie przebiły dna.
3. Na bokach komory lub przykręconych dystansach wykorzystaj osie z kart. W przykładzie NL 500 odległości od
   płaszczyzny odniesienia to **37, 69, 261 i 325 mm** dla Quadro oraz **37, 69, 293 i 325 mm** dla Dynapro. Karty
   stosują płytkie punkty trasowania, a dobór pilota zależy od wkrętów i płyty. Przed przykręceniem sprawdź
   rzeczywiste otwory w prowadnicy, poziom i równoległość.
4. Wsuń skrzynkę, sprawdź obydwa zatrzaski i mocowanie z tyłu, a następnie wyreguluj front. Sprawdź pełen wysuw
   razem z uchwytem przez otwarte drzwi. Limity prowadnic obejmują masę szuflady oraz zawartość. Nośność skrzynki
   i mocowań do podłoża zależy od wykonania.

[Hettich, instrukcja montażu, s. 1–2](https://webdata.drevotrust.cz/montazni_navody/hettich/Quadro%20V6/Montazni-navod_QV6_SFD_SiSy_EB23.pdf) · [GRASS, osie okuć, s. 13](https://mediacenter.grass.eu/Produktkataloge/Dynapro/PL/13/) · [GRASS, osadzanie i regulacja, s. 32–33](https://mediacenter.grass.eu/Produktkataloge/Dynapro/PL/32/)
