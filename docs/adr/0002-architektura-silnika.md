# ADR 0002: Architektura silnika — czysty rdzeń, `build()` i jedno źródło prawdy

## Context

Z jednej konfiguracji mebla trzeba uzyskać spójne: model 3D, listę formatek, listę okuć, obróbki (otwory, rowki),
rozkrój, cenę i instrukcję montażu. Jeśli każdy widok liczyłby wymiary po swojemu, wyniki szybko by się rozjechały.
Wzorzec z projektu `furniture-designer` (MIT): wszystkie widoki z jednej płaskiej listy formatek.
Szczegóły projektu: `docs/research/04-projekt-silnika.md`.

## Decision

- `src/core` to czysty TypeScript (bez React, DOM, three.js, `Date.now()`, `Math.random()`).
- Projekt (`Project`) przechowuje wyłącznie wybory użytkownika; walidowany schematami zod, z `schemaVersion`
  i łańcuchem migracji.
- `build(project, catalog) → BuildResult` jest czystą, deterministyczną funkcją (memoizowaną per bryła). Etapy:
  normalize → layout/solve → parts → joints → connectors → hardware → machining → ids → validation → outputs/assembly.
- `BuildResult` zawiera płaskie tablice `panels[]`, `hardware[]`, `linear[]`, `diagnostics[]` oraz wyniki
  (`cutList`, `bom`, `machining`, `nestingInput`, `price`, `assemblyPlan`). Wszystkie widoki i eksporty czytają tylko je.
- Układ wnętrza to **drzewo podziałów gilotynowych** (`split` z dzielnikami `partition | fixedShelf | adjShelf |
  virtual` albo `cell` z jednym wkładem). Każdy dzielnik przecina cały rodzic, więc formatki, złącza i kolejność
  montażu są jednoznaczne.
- Edycja przez czyste komendy `EditCommand` (reducery w `src/core/edit`); te same komendy są poprawkami
  proponowanymi przez reguły walidacji (`Diagnostic.fixes`).
- Producenci i systemy (zawiasy, szuflady, drzwi przesuwne, złącza, profile hurtowni) wpinają się przez interfejsy
  w `src/core/catalog/types.ts`; implementacje są w `src/catalog/` i są wstrzykiwane do `build()`.
- Planer montażu (kolejność i treść kroków) jest oddzielony od prezentera (obrazy kroków w `src/render`).

## Consequences

- Rdzeń da się w pełni przetestować w Node (testy jednostkowe, własności, wyniki złote) bez przeglądarki.
- Nowy producent = jeden plik implementujący interfejs + testy z jego dokumentacji.
- UI nie może liczyć wymiarów samodzielnie — każda potrzeba nowej informacji oznacza rozszerzenie `BuildResult`.
- Drzewo gilotynowe nie opisze układów, których nie da się zbudować standardowo (to zamierzone); scalanie komórek,
  które nie są rodzeństwem, przebudowuje drzewo albo jest odrzucane z podaniem powodu.
