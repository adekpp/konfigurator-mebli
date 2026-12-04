# ADR 0005: Katalog — wzory w TypeScript, dane w JSON, źródło i flaga `verified` przy każdej wartości

## Context

Wszystkie wymiary i reguły mają opierać się na realnych, sprawdzonych rozwiązaniach rynkowych. Część wartości
z researchu jest potwierdzona dokumentacją producenta, część pochodzi z praktyki lub słabych źródeł (fora, sklepy),
a niektórych nie udało się znaleźć (np. wzory GTV Axis Pro, długości profili Sevroll Gemini 18).

## Decision

- Każdy wpis katalogu ma metadane `{ id, name, maker, verified, sources: [{ url, note? }] }`.
- Wzory systemów (zawiasy, szuflady, drzwi przesuwne, złącza) to funkcje TypeScript implementujące interfejsy
  z `src/core/catalog/types.ts`; dane tabelaryczne (dekory, obrzeża, ceny, presety hurtowni) to JSON walidowany zod.
- Wartość bez potwierdzenia producenta ma `verified: false`. Aplikacja pokazuje diagnostykę `catalog.unverified`
  (info), a README paczki eksportu wymienia takie pozycje. Testy takich wartości mają prefiks `assumption:`.
- Dla każdej niezweryfikowanej wartości istnieje issue z etykietą `needs-verification`.
- Katalog ma wersję (`catalogVersion`) zapisywaną w projekcie, aby stare projekty dało się odtworzyć.

## Consequences

- Dodanie producenta wymaga dokumentacji źródłowej; „wymyślone” wartości nie przejdą przeglądu.
- Użytkownik widzi, które elementy trzeba sprawdzić przed zamówieniem.
- Zmiana wartości katalogu może zmienić wyniki złote — wymaga świadomej aktualizacji wzorców.
