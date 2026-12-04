# ADR 0004: Uniwersalna lista formatek i edytowalny profil hurtowni

## Context

Użytkownik nie wybrał jeszcze hurtowni. Na rynku nie ma jednej konwencji: większość hurtowni chce wymiaru gotowego
(z obrzeżem), część programów podaje wymiar do cięcia (netto); notacje obrzeży różnią się (PRO100 `-`/`=`, Forpłyt
4 × 1/0, eRozrys front/back/left/right, Optimik EdgeCodeT/R/B/L, OpenCutList `edge_*`). Research: `docs/research/01-*`.

## Decision

- Wewnętrznie każda formatka ma tożsamość krawędzi D1/D2/S1/S2 (ADR 0003); zawiasy i wiercenia od niej zależą.
- `CutListRow` zawiera wymiar gotowy (`l`, `w`) **i** wymiar do cięcia (`cutL`, `cutW` = gotowy − grubości obrzeży
  na przeciwległych krawędziach), flagę słojów, kody obrzeży dla D1/D2/S1/S2, obróbki zlecane hurtowni i uwagi
  (np. „wymiar krytyczny ±0,5” dla wypełnień drzwi przesuwnych).
- Eksport uniwersalny: CSV (UTF-8 z BOM, separator `;`, CRLF, przecinek dziesiętny, komórki nigdy nie zaczynają się
  od `= + - @`) i XLSX (arkusz na materiał i grubość). Nagłówek pliku opisuje konwencje (wymiar gotowy z obrzeżem,
  Długość = wzdłuż słojów, D1 = krawędź przednia, wzór na wymiar do cięcia, tolerancja); stopka podaje m² na materiał,
  mb obrzeży na kod i szacunek liczby arkuszy.
- Kolumny: `Lp; Etykieta; Nazwa; Moduł; Materiał; Gr; Dł. gotowa; Szer. gotowa; Ilość; Słoje (1/0); D1; D2; S1; S2;
  Legenda obrzeży; Dł. cięcia; Szer. cięcia; Obróbki; Uwagi`.
- `CuttingServiceProfile` jest edytowalną kopią presetu zapisaną w projekcie: arkusz (domyślnie 2800×2070), rzaz
  (4,4), okrawanie (10 mm na krawędź), min. formatka (240 × 100), dokładność (1 / 0,5 / 0,1), tolerancja (±1),
  naddatek obrzeża, usługi (puszki, rowek) i ceny. Walidacja i rozkrój korzystają z profilu.
- Eksportery konkretnych hurtowni (meble.pl, Forpłyt, eRozrys, PRO100) to cienkie mapowania tych samych wierszy —
  dodawane, gdy użytkownik wybierze hurtownię.

## Consequences

- Plik jest czytelny dla każdej hurtowni, nawet bez dedykowanego eksportera.
- Notacje bez tożsamości krawędzi (np. PRO100 `-`/`=`) tracą informację, którą krawędź okleić — dlatego nie są
  formatem wewnętrznym.
- Zmiana profilu przelicza walidację i rozkrój; zmiana dokładności także zaokrąglenia wymiarów.
