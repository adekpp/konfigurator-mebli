# Połączenie Minifix 15 z kołkami

Przykład dotyczy lewego boku 18 mm i wieńca 18 mm. Styk biegnie od tyłu do frontu na odcinku 600 mm. Z otwartej strony do wewnętrznego lica wieńca można przyłożyć wiertło i po montażu klucz SW4. Dla tej płyty katalog wskazuje jasny mimośród Häfele 262.26.034 oraz trzpień M200 B34 262.28.624. Kołek ustalający Marcopol Q6324 ma średnicę 8 mm i długość 35 mm. [Häfele, puszki, s. 7.13](https://files.hafele.co.uk/CatalogFiles/www/23T7-13.pdf) · [Häfele, trzpienie, s. 7.17](https://files.hafele.co.uk/CatalogFiles/www/23T7-17.pdf) · [Marcopol, kołki bukowe](https://marcopol.pl/wp-content/uploads/2021/03/Katalog_produktow-oferta_Simple_dla_branzy_meblarskiej_2019-1.pdf#page=40)

| Współrzędna wzdłuż styku, mierzona od tyłu | Bok od wewnątrz | Czoło wieńca | Lico wieńca |
|---|---|---|---|
| 75 i 375 mm | Pilot Ø5 × 12 mm | Kanał Ø8 × 34 mm, oś 9 mm od lica z puszką | Ø15 × 13,5 mm, środek 34 mm od łączonego czoła |
| 225 i 525 mm | Ø8 × 12,5 mm | Ø8 × 24 mm w osi płyty | — |

Na tym styku wypadają po dwie puszki, dwa trzpienie i dwa kołki. Puszka i kanał jej trzpienia spotykają się celowo. Na przeciwnym licu wspólnej przegrody algorytm szuka osobnego miejsca dla każdego zestawu. Uwzględnia pozostałe otwory, odsunięcie od krawędzi i wybranie pod HDF.

Geometrię puszki dla grubości od 15, 16, 18 i 19 mm określa tabela producenta. Dla płyty 25 mm w tym systemie stosowany jest wariant od 19 mm z osią 9,5 mm od lica puszki. Otwór pod gwint M200 ma Ø5, gwint ma długość 11 mm. Projekt przyjmuje pilot o głębokości 12 mm. Głębokości gniazd kołka dają łącznie 36,5 mm. Liczba par wynosi co najmniej dwie, a dla dłuższych styków rośnie o jedną na każde rozpoczęte 300 mm. Rozstaw, zapas na dnie i pasowanie kołków wymagają sprawdzenia na wybranym materiale. [Weryfikacja warsztatowa #111](https://github.com/adekpp/konfigurator-mebli/issues/111)

Przed połączeniem montuje się trzpienie i kołki na płytach leżących na stanowisku. Przy składaniu strzałka na puszce wskazuje wejście trzpienia. Planer sprawdza, czy daną płytę można wsunąć po osi złączy i dosięgnąć gniazd po dosunięciu. Przy osadzaniu HDF uwzględnia otwarte końce rowków. W trybie pionowym rezerwuje dla klucza co najmniej 40 mm lub więcej według pomiaru użytkownika. Dla każdej płyty szuka prostoliniowego dojścia poza obwiednią już ustawionych części na zmierzonym stanowisku. Przy płytach konstrukcyjnych dolicza 42 mm na wystające złącza B34. Plecy wsuwa w otwarte rowki bez tego dodatku. Gdy układu nie można złożyć przy podanych prześwitach, aplikacja wskazuje blokadę w instrukcji. Szuflady GTV H45 nadal korzystają z konfirmatów we własnej skrzynce.
