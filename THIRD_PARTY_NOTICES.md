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
| [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01), Jenelle van Heerden / Poly Haven | [CC0 1.0](https://polyhaven.com/license) | mapa koloru i mapa normalnych dębowego forniru, przekonwertowane do WebP i przechowywane lokalnie w `public/materials/` |
| [Chipboard 004](https://ambientcg.com/view?id=Chipboard004), ambientCG | [CC0 1.0](https://docs.ambientcg.com/license/) | mapa koloru surowej krawędzi płyty wiórowej, zmniejszona i przekonwertowana do WebP w `public/materials/` |

Tekstura dębu przedstawia przybliżony wygląd dekoru i jest mapowana zgodnie z osią długości formatki. Dla płyt jednolitych
wykończenie jest symulowane parametrem chropowatości i drobną, neutralną fakturą. Wzory i odcienie służą ocenie
projektu w podglądzie, a nazwy i kody na zamówieniu wskazują materiał katalogowy.

## Planowane (ADR 0006 i plan)

| Projekt | Licencja | Zakres użycia | Status |
|---|---|---|---|
| [Manwe-777/furniture-designer](https://github.com/Manwe-777/furniture-designer) | MIT | inspiracja architekturą (bez kopiowania kodu) | tylko wzorzec |
