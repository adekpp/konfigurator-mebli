# Czcionki dokumentów PDF

Roboto 2.138 (Regular i Bold, statyczne TTF bez hintingu) — czcionka kart wierceń, szablonów 1:1 i instrukcji.
Pliki są dołączane do paczki aplikacji (Vite kopiuje je przez `new URL(…, import.meta.url)` w `../fonts.ts`)
i ładowane z tego samego originu, bez CDN.

| Plik | SHA-256 |
|---|---|
| `Roboto-Regular.ttf` | `f3edb8058e523f5612bfd99d0745e661568ad85e1b6217bc62f786fabae624c6` |
| `Roboto-Bold.ttf` | `2ca2b3bfc2c2d43fa8f2b7227982d735fd537ecf113a4c56cc2d292bcc3106c8` |
| `LICENSE.txt` | `c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4` |

- Źródło: oficjalne repozytorium Google Fonts [googlefonts/roboto-2](https://github.com/googlefonts/roboto-2),
  wydanie [v2.138](https://github.com/googlefonts/roboto-2/releases/tag/v2.138), archiwum `roboto-unhinted.zip`
  (pobrane 2026-12-04). Pliki bez zmian.
- Licencja: Apache License 2.0 — pełny tekst w `LICENSE.txt` (identyczny z `LICENSE` w repozytorium źródłowym).
  Copyright 2011 Google Inc.
- Pokrycie: wszystkie polskie litery (ąćęłńóśźż, ĄĆĘŁŃÓŚŹŻ), cudzysłowy „”, półpauza i pauza, ×, °, Ø, ±, ↑, ↓.
  Brak strzałek ← → i znaku ⌀ — strzałki na rysunkach rysujemy wektorowo.
- Uwaga: nowsze Roboto 3.x (obecne w Google Fonts i w `googlefonts/roboto-3-classic`) ma licencję OFL-1.1.
  Zmiana wersji wymaga aktualizacji licencji tutaj i w `THIRD_PARTY_NOTICES.md`.
