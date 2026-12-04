# Laguna RAMA na torze GAMA

Obliczenia dotyczą rączki RAMA 88820000, ramiaka poziomego 88830000 i toru dolnego GAMA 88209000. Producent oznacza tę wersję jako archiwalną. Dostępność profili, pakowanie i mocowanie toru do podłoża wymagają potwierdzenia u wybranego dostawcy. [Zakres weryfikacji #102](https://github.com/adekpp/konfigurator-mebli/issues/102). [Karta systemu i numery profili](https://www.laguna.pl/produkty/rama-r-4-16-18/)

## Jedno wypełnienie

S i H to światło otworu. Dla każdej liczby skrzydeł tabela L1 podaje osobne szerokości cięcia płyty i szkła. Poniżej przykład dla S = 1800 mm i H = 2200 mm. Wyniki zaokrąglono do 0,1 mm.

| Skrzydła | Płyta 16/18 mm | Cięcie płyty | Szkło/lustro 4 mm | Cięcie szkła | Ramiak dla płyty / szkła |
|---:|---|---:|---|---:|---:|
| 2 | (S − 12)/2 | 894,0 | (S + 5)/2 | 902,5 | 865,0 / 864,5 |
| 3 | (S − 2)/3 | 599,3 | (S + 25)/3 | 608,3 | 570,3 / 570,3 |
| 4 | (S + 9)/4 | 452,3 | (S + 45)/4 | 461,3 | 423,3 / 423,3 |

Wysokość płyty wynosi H − 128 = 2072 mm, wysokość tafli H − 119 = 2081 mm, długość rączki H − 47 = 2153 mm. Poziome ramiaki oraz łączniki mają długość szerokość płyty − 29 mm lub szerokość szkła − 38 mm. Wersje dla 5–8 skrzydeł pochodzą z kolejnych kolumn tej samej tabeli. Dla skrzydła mieszanego wspólna długość poziomych profili musi pasować do obu szerokości. W kolumnie dla dwóch skrzydeł dokładne wyniki różnią się o 0,5 mm. Projekt dobiera jeden wymiar w kroku cięcia mieszczący się do 0,5 mm od obu wartości, a następnie wyznacza pasujące szerokości obu wypełnień. Przed cięciem sprawdź wymiar wspólnego ramiaka i luz na rzeczywistych profilach. [Instrukcja RAMA/GAMA, s. 1](https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf#page=1)

## Podział skrzydła

Segmenty biegną od dołu. Stała wysokość oznacza wymiar do cięcia. Wysokości proporcjonalne dzielą pozostałą pulę po odjęciu ramiaków, stałych segmentów i miejsc na łączniki. Dla oryginalnej tabeli L1 zewnętrzne gniazda odbierają po 40,5 mm gotowej ramy na końcu przy płycie lub 36 mm przy szkle. W przekroju uzupełniającym tego samego ramiaka 88830000 producent pokazuje dokładniejsze 40,4 mm i 35,9 mm. Projekt zachowuje podane w L1 całkowite wysokości cięcia. [L1, s. 1](https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf#page=1) [Profile 88830000 i 88870000, s. 2–3](https://instrukcje.laguna.pl/wp-content/uploads/Instrukcja_Laguna_Uniwersalna_Na_Ramiaku_raczki_symetryczne_2022_09_30.pdf#page=3)

Przy dwóch płytach odstęp między ciętymi krawędziami obejmuje 2 × 5,6 mm, przy dwóch taflach 2 × 1,1 mm. Dla styku płyty ze szkłem rysunek zestawu RAMA/GAMA podaje bezpośrednio 6,2 mm. Łącznik ma przekrój 28 × 20,5 mm, a górny i dolny ramiak 48,8 × 20,5 mm. [RAMA/GAMA, s. 1, przekrój pionowy](https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf#page=1) [Przekrój łącznika 88870000, s. 3](https://instrukcje.laguna.pl/wp-content/uploads/Instrukcja_Laguna_Uniwersalna_Na_Ramiaku_raczki_symetryczne_2022_09_30.pdf#page=3) [Katalog Laguna, s. 59](https://www.drewtrans.pl/wp-content/uploads/2022/01/Katalog_Laguna_2020.pdf#page=59)

W [przykładzie M5 – Laguna RAMA, płyta i lustro](../../fixtures/projects/M5-laguna-rama-gama.json) światło wynosi 1764 × 2264 mm. Obie rączki każdego skrzydła mają 2217 mm. Lewe skrzydło otrzymuje ramiaki i łącznik po 847 mm. Na dolną płytę przypada 876 × 900 mm. Na górne lustro przypada 885 × 1234 mm. Suma wysokości wypełnień ma 2134 mm po zaokrągleniu w dół wyniku 2217 − 40,5 − 36 − 6,2. Lustro całego prawego skrzydła ma 885 × 2145 mm. Lista dla szklarza obejmuje dwa odrębne formaty. Lista płyt obejmuje jedno wypełnienie.

## Mocowanie i zakup

Przekrój rączki w instrukcji tego zestawu ma 28 × 29 mm. Zakładka wynosi 34 mm. Między sąsiednimi rączkami jest 9 mm luzu, więc rozstaw skrzydeł wynosi 29 + 9 = 38 mm. Wysokość górnej krawędzi ramiaka jest o 26 mm niższa od górnej krawędzi światła. Przy długości rączki H − 47 mm daje to nominalny odstęp 21 mm nad dołem światła. W podglądzie oba skrzydła są wyśrodkowane w obrysie toru. [L1, s. 1, przekrój pionowy i detal zakładki](https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf#page=1)

Górny tor 88840000 ma przekrój 77,2 × 40 mm i zaczyna się przy przedniej krawędzi zabudowy. Dolny tor GAMA 88209000 ma przekrój 51,7 × 15,3 mm i jest cofnięty o 13,5 mm. Dodatkowe 15 mm za torami to przyjęty w projekcie odstęp od wyposażenia. Przed wierceniem należy przyłożyć właściwe listwy montażowe i przenieść pozycje z okuć. [L1, s. 3, rys. 7](https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf#page=3) [Katalog Laguna 2020, s. drukowane 112–113, PDF s. 59](https://www.drewtrans.pl/wp-content/uploads/2022/01/Katalog_Laguna_2020.pdf#page=59)

Producent podaje maksymalnie 50 kg na kompletne skrzydło. Program liczy łączną masę wypełnień. Masę okuć i ramy należy uwzględnić przy potwierdzaniu dopuszczalnego obciążenia. [L1, s. 1](https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf#page=1)

Płyta 18 mm wchodzi bez klina, przy 16 mm należy zastosować klin do płyty, przy 4 mm odpowiedni klin do szkła. Sposób osadzania kolejnych segmentów pokazano na s. 3. Prowadniki górne należy odsunąć co najmniej 65 mm od końców. Rozstaw i rodzaj mocowania toru do konkretnego podłoża oraz kompletację i długość klinów trzeba ustalić z dostawcą. [L1, s. 2–3, rys. 2.1–2.3, 3 i 6–9](https://instrukcje.laguna.pl/wp-content/uploads/rama_gama.pdf#page=2)

Pozycja lustra w projekcie to AGC Mirox MNGE SAFE+ 4 mm z folią przeciwodpryskową na tylnej stronie. AGC wskazuje masę 10 kg/m² i dopuszcza zastosowanie w ramowych drzwiach przesuwnych. Projekt zamawia stępione krawędzie bez ozdobnej fazy. Dla bezbarwnej tafli specyfikacja zamówienia przewiduje szkło hartowane po obróbce krawędzi. Ostateczne parametry dostawy uzgadnia szklarz. [Mirox, karta montażu, tabela mas](https://www.agc-yourglass.com/sites/default/files/2023-05/IG_Mirox_V04_EN.pdf#page=9) [AGC, zastosowania i zabezpieczenie SAFE+](https://www.agc-yourglass.com/sites/default/files/2024-04/IG_FIX-IN_V15_EN.pdf#page=16)
