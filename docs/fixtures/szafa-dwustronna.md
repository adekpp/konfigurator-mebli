# Szafa z drzwiami przesuwnymi od przodu i tyłu

W kroku **Wymiary i korpus** wybierz **Pusta szafa** i podaj wymiary. W kroku **Drzwi przesuwne** dodaj zestaw od **Przodu**. Wybierz **Tył**, ustaw konstrukcję bez pleców i dodaj drugi zestaw. Każda strona ma własny system, liczbę skrzydeł, wypełnienia i okucia. Podgląd 3D ma kamerę **Od tyłu**. [Zgłoszenie #148](https://github.com/adekpp/konfigurator-mebli/issues/148)

## Przykład kontrolny

Przykład z testu przeglądarkowego ma 1800 mm szerokości, 2300 mm wysokości i 700 mm głębokości. Przedni zestaw to Sevroll Gemini 18 z profilem Fiona, a tylny to Gemini 18 z profilem Oaza. Grubość boków wynosi 18 mm. Cokół ma 100 mm, a górny i dolny wieniec po 18 mm. W obu otworach jest 1764 mm między bokami i 2164 mm między wieńcami. [Scenariusz od edycji do ZIP](../../e2e/specs/two-sided-wardrobe.spec.ts)

| Wielkość | Obliczenie w mm |
| --- | --- |
| Pas jednego zestawu Gemini 18 | 80 na tor i 15 luzu do wnętrza |
| Pas obu zestawów | 95 + 95 = 190 |
| Głębokość na wnętrze | 700 − 190 = 510 |
| Zakres wnętrza od tylnej krawędzi korpusu | od 95 do 605 |
| Oś torów od tylnej krawędzi korpusu | tył 40, przód 660 |

Skrzydła liczy się od lewej strony osoby stojącej przy danym otworze. Tylny zestaw jest obrócony o pół obrotu względem przedniego, dlatego profile kierunkowe i dekorowane lica zachowują orientację względem osoby obsługującej drzwi. Tory są osobno przypisane do stron, nawet kiedy mają tę samą długość i kod katalogowy. Kody na kartach formatek i odcinków zawierają `PRZ` albo `TYL`. Wolna głębokość wnętrza wynika z odstępów obu systemów. Jeśli zostanie jej za mało, aplikacja podaje dane do zwiększenia głębokości albo zmiany okuć. Przyjętą dla Gemini strefę torów potwierdź z dostawcą przed zamówieniem. [Wzory i źródła systemu Gemini 18](../research/03-okucia.md) · [Test geometrii](../../tests/engine/twoSidedWardrobe.test.ts)

## Dokumentacja i mocowanie

Paczka obejmuje oba komplety w zamówieniu drzwi, liście okuć i plikach produkcyjnych. Wykonawca widzi stronę na etykietach i rzutach. Korpus bez pleców wymaga ustalenia rzeczywistego usztywnienia i mocowania. Opis uzgodniony z wykonawcą wpisz w **Drzwi przesuwne → Tył → Usztywnienie i mocowanie szafy**. Trafi do kroku montażu przed osadzeniem torów i zawieszeniem skrzydeł. Przed zapisaniem opisu można obejrzeć podgląd i pobrać formatki oraz listy okuć. Instrukcja montażu jest dostępna po uzupełnieniu tego kroku.

Wyposażenie ruchome, takie jak szuflady i podnośniki garderoby, pozostaje skierowane ku przodowi. Od strony tylnej można sięgać do tego samego wnętrza przez otwarte skrzydła. Przy różnych podziałach skrzydeł po obu stronach plan wnętrza przyjmuje zakładki przednie za punkt odniesienia do automatycznego rozmieszczenia przegród. Ostrzeżenie o dostępności pojawia się osobno dla każdej strony. Projekty z dotychczasowym zapisem montażu od przodu otwierają się w tym samym wariancie.
