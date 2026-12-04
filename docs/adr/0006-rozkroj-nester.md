# ADR 0006: Rozkrój — optymalizator za interfejsem `Nester`

## Context

Rozkrój w aplikacji pozwala oszacować liczbę arkuszy i obejrzeć rozmieszczenie formatek. Hurtownia przygotowuje własny rozkrój.
Potrzebne: cięcia gilotynowe, rzaz, okrawanie arkusza, blokada obrotu dla dekorów ze słojami, a dla drzwi przesuwnych
także rozkrój 1D profili i torów. Ocena bibliotek: `docs/research/05-projekt-aplikacji.md` (§1).

## Decision

- Interfejs `Nester` w `src/nesting` (wejście: `NestingInput` z wymiarami do cięcia, flagą słojów, arkuszem po
  okrawaniu i rzazem; wyjście: rozmieszczenie, sekwencja cięć, odpady, lista nieumieszczonych formatek).
- Implementacja domyślna: rdzeń TypeScript z `Nagatani/wood-cutting-optimizer` (MIT) skopiowany do
  `src/nesting/vendor/` z plikiem LICENSE i wpisem w `THIRD_PARTY_NOTICES.md`, przypięty do konkretnego commitu.
- Własne testy własności: brak przenikania, formatki w arkuszu po okrawaniu, odstępy ≥ rzaz, słoje respektowane,
  każda formatka umieszczona albo zgłoszona.
- Uruchamiany w workerze, 300 ms po ostatniej zmianie. Awaryjnie: własna heurystyka gilotynowa first-fit-decreasing.
- Dla liniowych profili i torów drzwi lista zakupowa i plik rozkroju korzystają ze wspólnej funkcji
  `planLinearStock` w `src/core/outputs/linearStock.ts`. Każdy typ profilu planujemy osobno z jego długości
  handlowych, od najdłuższego potrzebnego odcinka. Dla kolejnej sztangi wybieramy największy udział wyrobu
  w jej długości. Mierzymy od fabrycznego końca i uwzględniamy rzaz po każdym skróceniu. Odcinek dokładnie
  równy pozostałej długości sztangi wykorzystuje się w całości. Wartość rzazu pochodzi z profilu hurtowni
  i wymaga potwierdzenia dla używanej piły do aluminium.

## Consequences

- Młode repozytorium źródłowe (jeden autor) jest odizolowane — można je wymienić bez zmian w reszcie aplikacji.
- Wynik rozkroju jest orientacyjny i tak opisany w UI oraz w eksporcie.
