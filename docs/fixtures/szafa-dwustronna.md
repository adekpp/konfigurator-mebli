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

## Drążki w głąb i piętrowo

W kroku **Wnętrze** wskaż komorę, wybierz drążek i zmień **Układ drążków** na **Dwa obok siebie (przód i tył)**, **Dwa jeden nad drugim (góra i dół)** albo układ czterech drążków. Podaj wymiary swoich ubrań na wieszakach. Konfigurator porównuje je z miejscem pozostałym po założeniu obu zestawów drzwi. Domyślne obrysy to 550 mm w głąb i 1000 mm od spodu drążka do dołu ubrania. Przy krótkiej odzieży można podać wymiar z pomiaru. [Elfa, plan garderoby](https://elfa.com/en/inspire-me/wardrobe) · [IKEA, plan miejsca na ubrania](https://www.ikea.com.hk/en/rooms/storage/how-to/step-by-step--find-your-perfect-clothes-storage-system)

W szafie z dwoma zestawami Gemini potrzeba 190 mm na obie strefy drzwi. Przy korpusie głębokim na 1300 mm pozostaje 1110 mm, czyli 555 mm na każdy z dwóch rzędów. Osie są na 372,5 mm i 927,5 mm od tylnej krawędzi. Przy świetle komory 2164 mm i przesunięciu osi 41 mm do dyspozycji jest po 1026 mm pod rurą na obu poziomach. W obliczeniu odejmuje się 41 mm nad osią i połowę wysokości rury 30 mm w każdej strefie pionowej. [Test geometrii i montażu](../../tests/engine/multipleRailAssembly.test.ts)

Przy dłuższych drążkach wspornik środkowy wymaga stałej płyty powyżej. Jeżeli dolny drążek nie ma takiego podparcia, edytor podaje szerokość komory i rozpiętość wymagającą zmiany. Można wtedy użyć stałej półki między dwiema komorami i dobrać drążek do każdej z nich albo skrócić rozpiętość przegrodą. Instrukcja wyznacza osie gniazd od krawędzi boku i strony płyty. Rozstaw wkrętów przenosi się z kupionych wsporników. [Karta podpory Hettich](https://shop-diy.hettich.com/de_EN/Hettich/Cabinet-interior-fittings-%26-Accessories/Cabinet-tubes-%26-Cabinet-tube-bearing/Wardrobe-rail-center-bearingt-for-oval-wardrobe-rails%2C-Distance-41-mm%2C-%C3%98-15-30-mm%2C-die-cast-zinc-white/p/9120560)

## Usztywnienie z dostępem z obu stron

- **Rama ze sztywnymi narożami.** Rozważ ramę na obwodzie otworu, np. stalową, gdy wnętrze ma być dostępne na wylot. Sztywne połączenia ograniczają przekoszenie w płaszczyźnie ramy. [SCI, zasada działania ram portalowych](https://steelconstruction.info/topics/design/portal-frames/)
- **Stężenie X między rzędami.** Dwie przekątne w płaszczyźnie równoległej do drzwi pomagają ograniczyć przekoszenie korpusu na boki. Każdy rząd obsługuje się od własnej strony. W przykładzie 1300 mm między dwoma wyśrodkowanymi rzędami o głębokości 550 mm zostaje 5 mm. Opis usztywnienia trafia do instrukcji, a potrzebne miejsce na profile i łączniki trzeba doliczyć przy wyborze głębokości szafy. Przykład producenta dotyczy otwartego systemu z własnymi wymaganiami dotyczącymi mocowania. [IKEA, stężenia systemu ELVARLI](https://www.ikea.com/ch/en/customer-service/knowledge/articles/cd3ce433-3df0-43ed-97f1-a1568d587566.html)
- **Płyta w jednej wydzielonej komorze.** Płyta, np. ze sklejki, sztywno połączona z górą, dołem i bokami komory, może usztywnić jej obrys. Ustawiona w głębi komory oddziela dwie jej części dostępne od przeciwnych stron. Sąsiednie komory mogą zachować dostęp na wylot. [Purdue University, badania sztywności mebli płytowych i ramowych](https://docs.lib.purdue.edu/dissertations/AAI3075728/)

Stałe przegrody pomagają skrócić odcinki między podporami wieńców i półek. Wykonawca sprawdza ich ugięcie, przekoszenie szafy na boki i w głąb oraz skręcanie całego korpusu. Uwzględnia masę skrzydeł, torów i zawartości. Sprawdza też miejsce na ubrania i prześwit dla skrzydeł. Przekroje, połączenia i zabezpieczenie przed przewróceniem dobiera do projektu i rzeczywistego podłoża. W opisie dla montażu podaj zarówno układ usztywnienia, jak i uzgodnione punkty mocowania do elementów nośnych budynku. [Purdue University, badania ugięcia paneli](https://docs.lib.purdue.edu/dissertations/AAI3075653/) · [SCI, zasady stężania w różnych kierunkach](https://steelconstruction.info/topics/design/braced-frames/) · [PKN, zakres PN-EN 14749+A1](https://sklep.pkn.pl/pn-en-14749-a1-2022-10p.html)
