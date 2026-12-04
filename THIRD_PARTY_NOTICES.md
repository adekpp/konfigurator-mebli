# Informacje o kodzie i zasobach zewnętrznych

Ten plik wymienia kod, dane i zasoby pochodzące z zewnętrznych projektów wraz z ich licencjami.
Zależności instalowane przez pnpm mają licencje w swoich pakietach; licencje zależności produkcyjnych sprawdza
`pnpm licenses:check` (krok `pnpm verify`; `scripts/check-licenses.ts`, wyjątki z uzasadnieniem:
`scripts/license-exceptions.json`).

## Wykorzystane

| Projekt | Licencja | Zakres użycia |
|---|---|---|
| [shadcn/ui](https://github.com/shadcn-ui/ui) | MIT | komponenty skopiowane do `src/ui/components/ui/` (np. `button.tsx`) i konwencja motywu w `src/ui/styles.css` |
| [Nagatani/wood-cutting-optimizer, f6a19fd](https://github.com/Nagatani/wood-cutting-optimizer/blob/f6a19fd4bb3d0e9d772f0705b493e572af056fb3/packages/typescript/src/optimizer2d.ts) | MIT | adaptacja dopasowania prostokątów i cięć gilotynowych do jednego formatu arkusza w `src/nesting/vendor/guillotine.ts`; [pełna licencja](src/nesting/vendor/LICENSE) |
| [Inter](https://github.com/rsms/inter) przez [@fontsource-variable/inter](https://fontsource.org/fonts/inter) | OFL-1.1 | czcionka interfejsu dołączana do paczki aplikacji (bez CDN) |
| [Roboto 2.138](https://github.com/googlefonts/roboto-2/releases/tag/v2.138) (Google Fonts) | Apache-2.0 | czcionka dokumentów PDF: TTF Regular i Bold bez zmian w `src/export/pdf/fonts/` (licencja w `LICENSE.txt`, pochodzenie w `README.md`), ładowana przez worker eksportu z originu aplikacji (bez CDN) |

## Planowane (ADR 0006 i plan)

| Projekt | Licencja | Zakres użycia | Status |
|---|---|---|---|
| [Manwe-777/furniture-designer](https://github.com/Manwe-777/furniture-designer) | MIT | inspiracja architekturą (bez kopiowania kodu) | tylko wzorzec |
| Tekstury CC0 ([ambientCG](https://ambientcg.com), [Poly Haven](https://polyhaven.com)) | CC0 | tekstury płyt barwione per dekor | planowane (M1) |
