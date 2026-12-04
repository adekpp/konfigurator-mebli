# ADR 0007: Weryfikacja lokalna (`pnpm verify`) zamiast CI na GitHub Actions

## Context

- W M0 powstało CI na GitHub Actions: `ci.yml` (lint, typy, testy, build, licencje, budżet rozmiaru, E2E na każdym
  PR i po scaleniu) i `nightly.yml` (pełny zestaw co noc na Ubuntu i Windows). Jedyną rolą CI była niezależna bramka
  dla PR-ów scalanych przez agenta (plan: „agent merguje sam po zielonym CI”).
- Repozytorium jest prywatne, więc każdy przebieg zużywa minuty Actions z puli konta użytkownika. Windows liczy
  się ×2, a każdy job zaokrągla się w górę do pełnej minuty. Pierwszy dzień pracy (2026-12-04) zużył 32 joby
  i 67 minut rozliczeniowych, z czego 34 przypadły na Windows.
- Aplikacja działa lokalnie, bez serwera. Pracujemy na Windows, który jest też systemem docelowym, a agent i tak
  uruchamia te same kontrole lokalnie przed PR-em.
- CI dawało jednak trzy rzeczy, których zwykłe lokalne komendy nie dają:
  - czystą kopię commita (żadnego „u mnie działa”: niezatwierdzonych plików, starych `node_modules`, wyników
    poprzednich buildów);
  - przebieg na Linuksie;
  - wynik przypięty do PR-a.
- Decyzja użytkownika z 2026-12-04: rezygnujemy z GitHub Actions.

## Decision

- Workflowy `ci.yml` i `nightly.yml` usunięto (wcześniej wyłączono je przez `gh workflow disable`). Repo nie używa
  GitHub Actions.
- Bramką scalania jest `pnpm verify --pr <nr> --merge` (`scripts/verify.ts`) uruchamiane na maszynie agenta.
  Skrypt:
  - weryfikuje dokładnie HEAD PR-a pobrany z GitHuba, w tymczasowym `git worktree` (tylko pliki zatwierdzone);
    przyjmuje tylko PR-y z gałęzi tego repozytorium, nie z forków;
  - wymaga, żeby PR zawierał aktualną gałąź bazową — wtedy squash merge daje dokładnie sprawdzone drzewo plików;
  - wykonuje kroki: `pnpm install --frozen-lockfile`, licencje, lint, typy, testy, build, budżet rozmiaru,
    przeglądarkę Playwright i E2E;
  - uruchamia kroki w środowisku bez zmiennych `pnpm run`, bez `node_modules/.bin` bieżącej kopii w PATH i bez
    zmiennych z sekretami (tokeny, klucze, hasła), z `CI=1` (zakaz `.only` w Vitest i Playwright) i z wolnym portem
    dla E2E;
  - dodaje raport Markdown jako komentarz w PR: SHA, gałąź bazowa, środowisko, wynik i czas każdego kroku;
  - przy zielonym wyniku:
    - ponownie sprawdza aktualność względem gałęzi bazowej;
    - scala przez `gh pr merge --squash --match-head-commit <SHA>` (GitHub odrzuci scalenie, jeśli HEAD PR-a
      zmienił się po weryfikacji);
    - usuwa gałąź PR-a na GitHubie.
- `pnpm verify` bez argumentów sprawdza commit HEAD w trakcie pracy, a `pnpm verify <ref>` — dowolny commit.

## Consequences

- Zero minut Actions. Weryfikacja trwa kilka minut lokalnie: instalacja korzysta z magazynu pnpm, a build robi się
  dwa razy (raz osobno, raz w E2E).
- Bramkę pilnuje procedura (`CLAUDE.md`) i raport w PR, nie serwer GitHuba. Tak było już przy CI: ochrona gałęzi
  i wymagane checki w prywatnym repo wymagają płatnego planu (GitHub API: „Upgrade to GitHub Pro…”, 2026-12-04).
- `pnpm verify` nie jest piaskownicą jak maszyna wirtualna Actions: kod PR-a (instalacja, testy, build) działa
  z uprawnieniami użytkownika, tak samo jak zwykłe `pnpm test`. Stąd odmowa dla forków i filtr sekretów. Gdyby repo
  dostało zewnętrznych współtwórców, kroki trzeba przenieść do kontenera (nowy ADR).
- Weryfikację uruchamia ten sam agent, który pisze kod, więc jest mniej niezależna niż CI. Kompensują to czysta kopia
  commita, `--match-head-commit`, raport w PR i przegląd użytkownika po każdym kamieniu milowym.
- Weryfikacja działa tylko na Windows, bez przebiegu na Linuksie. Ryzyko różnic platform (wielkość liter w ścieżkach,
  separatory) zostaje. Powrót do Actions, np. ręcznie uruchamianego workflow, wymaga nowej decyzji użytkownika
  i nowego ADR.
- Wzorce zrzutów ekranu Playwright mają powstawać wyłącznie w obrazie Docker `mcr.microsoft.com/playwright:v1.65.2-noble`.
  Zamiast planowanego workflow `update-snapshots.yml` powstaną lokalnie, w tym obrazie (Docker na maszynie pracy).
  Szczegóły ustali zadanie, które wprowadzi porównywanie zrzutów.
- Usunięto kod zależny od Actions: adnotacje `::error` i `GITHUB_STEP_SUMMARY` w `scripts/check-*.ts` oraz reporter
  `github` w Playwright.
