# Wyniki złote

Zatwierdzone wyniki, z którymi testy porównują wynik bajt po bajcie (`tests/golden/harness.ts`).

| Katalog | Zawartość |
|---|---|
| `katalog/` | raport pozycji katalogu bez potwierdzenia producenta |
| `R1a/`, `R1b/` | lista formatek, okucia, diagnostyki, kroki montażu, rzut wnętrza (`front.svg`) i rzut przy zamkniętych drzwiach (`front-z-drzwiami.svg`) |

**Pliki w tym katalogu nigdy nie są aktualizowane automatycznie.** Przy różnicy test zapisuje obok wzorca plik
`*.actual` (ignorowany przez git) i kończy się błędem. Akceptacja zmiany:

1. `pnpm golden:diff [wzorzec]` — przegląd różnic.
2. Porównanie z ręcznym wyliczeniem w `docs/fixtures/` (albo poprawka wyliczenia, jeśli to ono było błędne).
3. Ręczne przeniesienie pliku `.actual` na miejsce wzorca.
4. Opis zmiany i jej przyczyny w PR.

Pliki CSV mają końce linii CRLF i są wyłączone z normalizacji końców linii (`.gitattributes`).
