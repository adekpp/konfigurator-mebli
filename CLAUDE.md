# Konfigurator mebli — instrukcje dla agentów

Parametryczny konfigurator mebli dla majsterkowiczów (rynek PL). Z konfiguracji powstaje model 3D, lista formatek
dla hurtowni, lista okuć, karty wierceń, szablony 1:1 i instrukcja montażu.

- Plan i research: `docs/plan-wdrozenia.md`, `docs/research/` (raporty źródłowe z URL-ami), decyzje: `docs/adr/`.
- Stan prac: `docs/PROJECT_STATE.md` + GitHub Project „Konfigurator mebli” (milestones M0–M9, issues).
- Słownik pojęć PL ↔ EN: `docs/glossary.md`.

## Język

- UI, dokumentacja, komentarze w kodzie, commity, opisy issue i PR — **po polsku, z polskimi znakami**.
- Identyfikatory w kodzie (typy, funkcje, pliki) — po angielsku, zgodnie ze słownikiem.
- Raporty w `docs/research/` są po angielsku (materiał źródłowy) — nie tłumaczyć ich.

## Komendy

```
pnpm install        # zależności (pnpm 10, Node 26)
pnpm dev            # serwer deweloperski Vite
pnpm lint           # biome ci (lint + format check)
pnpm lint:fix       # biome check --write (poprawki, formatowanie, porządek importów)
pnpm format         # biome format --write
pnpm typecheck      # tsc -b (TypeScript 7, tylko sprawdzanie typów)
pnpm test           # vitest run (jednostkowe, własności, granice architektury, wyniki złote)
pnpm build          # vite build
pnpm size:check     # budżet rozmiaru paczki po buildzie (scripts/check-bundle-size.ts)
pnpm licenses:check # licencje zależności produkcyjnych (scripts/check-licenses.ts)
pnpm e2e            # playwright test: build + vite preview + smoke (najpierw: pnpm exec playwright install chromium)
pnpm verify         # wszystkie kontrole na czystej kopii commita (git worktree); --pr <nr> [--merge] (scripts/verify.ts)
```

Przed PR: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm size:check && pnpm licenses:check && pnpm e2e`.
Repo nie używa GitHub Actions (ADR 0007): bramką scalania jest `pnpm verify --pr <nr> --merge` na maszynie agenta.

Granice modułów czystych pilnują trzy warstwy: `tsconfig.pure.json` (bez typów DOM), reguły Biome
(`noRestrictedImports`, `noRestrictedGlobals`) i test `tests/architecture/boundaries.test.ts` (kierunek importów
między strefami, dozwolone pakiety, zakaz `Math.random`/`Date`). Nową strefę lub pakiet dopisuje się świadomie
w tych trzech miejscach. Komponenty shadcn/ui dodawane przez CLI importują pakiet `cn` — przepinamy je na
`@/ui/lib/utils` i nie dodajemy pakietu `cn`.

## Architektura (szczegóły: ADR 0002–0006)

- `src/core` — czysty TypeScript: model (zod), komendy edycji, geometria, liczby, wzory ogólne, silnik `build()`,
  walidacja, wyniki (lista formatek, BOM, obróbki), planer montażu. **Bez React, DOM, three.js, zegara i losowości.**
- `src/catalog` — implementacje i dane katalogu (płyty, obrzeża, okucia, systemy drzwi, profile hurtowni);
  interfejsy są w `src/core/catalog/types.ts`. Katalog jest wstrzykiwany do `build(project, catalog)`.
- `src/nesting`, `src/i18n`, `src/drawings`, `src/render/scene` — również czyste (bez DOM).
- `src/render/three`, `src/export`, `src/workers`, `src/persistence`, `src/state`, `src/ui` — warstwa aplikacji.
- `src/export` i `src/workers` działają w workerze eksportu (comlink): `tsconfig.worker.json` (lib WebWorker)
  i Biome (`noRestrictedGlobals`: `window`, `document`) — bez DOM. PDF: pdfmake (build przeglądarkowy, też w testach
  Node), czcionka Roboto z `src/export/pdf/fonts/`, wymiary przez `mmToPt` (mm·72/25,4).
- Jedno źródło prawdy: 3D, listy, rysunki i instrukcja czytają ten sam `BuildResult`. Nie liczyć wymiarów w UI.
- Granice importów pilnują referencje projektów TS i reguły Biome — nie obchodzić ich.

## Zasady domenowe (obowiązkowe)

- **Każda liczba w katalogu** (wymiar, wzór, limit) ma `sources[]` z URL i flagę `verified`. Wartość bez
  potwierdzenia producenta → `verified: false` + issue z etykietą `needs-verification`. Nie wymyślamy wartości okuć.
- Wymiary w mm. Geometria i wzory producentów liczone na **grubości rzeczywistej** (`tAct`), grubość nominalna
  tylko w kolumnie „Gr”. Zaokrąglanie raz, przy tworzeniu formatki (ADR 0003).
- Konwencje formatki: L = długość wzdłuż słojów (pierwszy wymiar listy), krawędzie D1/D2 wzdłuż L (D1 = widoczna),
  S1/S2 wzdłuż W, lico A przy z = T, narożnik 0 = S1 ∩ D1 na licu A (ADR 0003).
- Lista formatek: wymiar gotowy (z obrzeżem) i wymiar do cięcia, obrzeże osobno dla D1/D2/S1/S2 (ADR 0004).

## Testy

- Każdy wzór producenta: test tabelaryczny z komentarzem wskazującym źródło (URL + strona). Wartości niezweryfikowane:
  nazwa testu zaczyna się od `assumption:`.
- Niezmienniki (fast-check) w plikach `*.property.test.ts`.
- Wyniki złote (`fixtures/golden/`) **nigdy nie są aktualizowane automatycznie** — tylko po ręcznym przeglądzie
  diffu i zgodności z ręcznym wyliczeniem w `docs/fixtures/`.

## Workflow (GitHub)

- Każde nietrywialne zadanie ma issue (sekcje: Context, Goal, Acceptance criteria, Technical notes, Dependencies,
  Verification) w odpowiednim milestonie i w Projekcie (Status, Priority).
- Gałąź `issue/<nr>-<krótki-opis>` → PR z `Closes #<nr>` → własny przegląd diffu → `pnpm verify --pr <nr> --merge`:
  czysta kopia HEAD PR-a, raport w komentarzu PR, przy zielonym wyniku **squash merge wykonuje agent** (zgoda
  użytkownika z 2026-12-04; ADR 0007). Nie scalać bez zielonej weryfikacji aktualnego HEAD PR-a ani innym poleceniem.
  PR musi zawierać aktualny `main` (inaczej: scal `main` do gałęzi i powtórz).
- Status w Projekcie: Backlog → Ready → In Progress → Review → Done.
- Przed końcem sesji lub przy przekazaniu pracy: komentarz „Agent handoff” (szablon skilla `github-project-manager`).
- Commity: po polsku, w trybie rozkazującym lub opisowym, z odnośnikiem do issue.

## Licencje

- Nie kopiować kodu ani danych z projektów GPL/AGPL/SSPL ani bez licencji (np. OpenCutList, master-robe-builder).
- Kod MIT (np. `furniture-designer`, `wood-cutting-optimizer`) — tylko z atrybucją w `THIRD_PARTY_NOTICES.md`.
- Zależności produkcyjne: tylko licencje z listy `ALLOWED_LICENSES` w `scripts/check-licenses.ts`; GPL/LGPL/AGPL/SSPL
  i licencje nieznane blokuje `pnpm licenses:check` (krok `pnpm verify`). Odstępstwo dla pakietu — wyłącznie wpis
  z uzasadnieniem w `scripts/license-exceptions.json`, przeglądany w PR.
- Bez zdjęć dekorów i rysunków okuć producentów: tekstury CC0, własne symbole. Bez zasobów z CDN.
