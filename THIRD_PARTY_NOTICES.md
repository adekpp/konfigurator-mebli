# Informacje o kodzie i zasobach zewnętrznych

Ten plik wymienia kod, dane i zasoby pochodzące z zewnętrznych projektów wraz z ich licencjami.
Zależności instalowane przez pnpm mają licencje w swoich pakietach; licencje zależności produkcyjnych sprawdza
w CI `pnpm licenses:check` (`scripts/check-licenses.ts`, wyjątki z uzasadnieniem: `scripts/license-exceptions.json`).

## Wykorzystane

| Projekt | Licencja | Zakres użycia |
|---|---|---|
| [shadcn/ui](https://github.com/shadcn-ui/ui) | MIT | komponenty skopiowane do `src/ui/components/ui/` (np. `button.tsx`) i konwencja motywu w `src/ui/styles.css` |
| [Inter](https://github.com/rsms/inter) przez [@fontsource-variable/inter](https://fontsource.org/fonts/inter) | OFL-1.1 | czcionka interfejsu dołączana do paczki aplikacji (bez CDN) |

## Planowane (ADR 0006 i plan)

| Projekt | Licencja | Zakres użycia | Status |
|---|---|---|---|
| [Nagatani/wood-cutting-optimizer](https://github.com/Nagatani/wood-cutting-optimizer) | MIT | rdzeń TS optymalizacji rozkroju w `src/nesting/vendor/` | planowane (M3) |
| [Manwe-777/furniture-designer](https://github.com/Manwe-777/furniture-designer) | MIT | inspiracja architekturą (bez kopiowania kodu) | tylko wzorzec |
| Tekstury CC0 ([ambientCG](https://ambientcg.com), [Poly Haven](https://polyhaven.com)) | CC0 | tekstury płyt barwione per dekor | planowane (M1) |
| Czcionka Roboto | Apache-2.0 | PDF i rysunki (polskie znaki) | planowane (spike #17) |
