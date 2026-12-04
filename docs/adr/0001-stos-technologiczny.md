# ADR 0001: Stos technologiczny — SPA w React 19.3 + three.js, TypeScript 7, Biome

## Context

Konfigurator ma działać w przeglądarce, lokalnie i bez serwera (później hosting statyczny). Potrzebne są: interaktywny
widok 3D, edytor 2D, generowanie PDF/XLSX/CSV/DXF/ZIP w przeglądarce oraz łatwo testowalny rdzeń obliczeniowy.
Wersje sprawdzone w rejestrze npm 2026-12-04 (`docs/research/05-projekt-aplikacji.md`):

- `typescript@latest` = 7.0.2 (natywny kompilator, bez JS API do wersji 7.1);
- `typescript-eslint@8.74.0` wspiera tylko `typescript >=4.8.4 <6.1.0` — ESLint z regułami typów nie zadziała z TS 7;
- `@react-three/fiber@9.8.2` wymaga `react >=19 <19.4`.

Rozważane alternatywy: aplikacja desktopowa (Tauri/Electron) i wtyczka do CAD (FreeCAD/SketchUp) — odrzucone
w rozmowie z użytkownikiem na rzecz aplikacji webowej.

## Decision

- Vite 8.4 + @vitejs/plugin-react 6.3, pnpm 10 (pin `packageManager`), Node 26.
- TypeScript 7.0 w trybie `strict` (+ `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `verbatimModuleSyntax`, `erasableSyntaxOnly`), `tsc -b` wyłącznie do sprawdzania typów.
- React 19.3 przypięty `~19.3`; three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7 (WebGLRenderer).
- Stan: zustand 5 + immer + zundo; schematy: zod 4.
- UI: Tailwind CSS 4 + shadcn/ui (Radix), lucide-react; UI wyłącznie po polsku.
- Lint i formatowanie: Biome 2.6 (bez ESLint).
- Testy: Vitest 5 + fast-check 4, Playwright 1.65 (E2E i zrzuty ekranu w obrazie Docker Linux).
- Pliki eksportowe tworzymy przez pdfmake 0.3, write-excel-file 4 i fflate. Do zapisu używamy idb-keyval,
  a do komunikacji z workerami używamy comlink.

## Consequences

- Granice zależności egzekwujemy referencjami projektów TS i regułami Biome (`noRestrictedImports`), a nie
  narzędziami wymagającymi starego API TypeScript (dependency-cruiser, typescript-eslint).
- Aktualizacje React powyżej 19.3 czekają na nową wersję R3F; three, @types/three, R3F i drei aktualizujemy razem.
- Jeśli któreś narzędzie będzie wymagać JS API TypeScript, awaryjnie użyjemy aliasu `@typescript/typescript6`.

## Aktualizacja zakresu eksportu z 2026-12-04

Dokumentacja wierceń DIY w M3 składa się z kart PDF i szablonów A4 w skali 1:1.
Wybór biblioteki i konwencji DXF odkładamy do pierwszego zamówienia testowego u wykonawcy CNC,
który potwierdzi odczyt stron, średnic i głębokości otworów. [Próba z hurtownią, #84](https://github.com/adekpp/konfigurator-mebli/issues/84).
