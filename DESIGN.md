# Interfejs konfiguratora

Konfigurator służy do projektowania mebla i przygotowania zamówienia. Podgląd zajmuje środek edytora, a ustawienia
aktualnego kroku są po prawej. Na węższych ekranach kroki mieszczą się w dwóch widocznych grupach. Wybór kroku
przenosi do jego ustawień. Przyciski **Podgląd** i **Ustawienia** pozwalają przechodzić między sekcjami tej samej strony.

## Nawigacja

- **Projekt** zawiera ustawienia mebla. **Zamówienie** zbiera okucia, kontrolę projektu i pliki. Aktywny krok
  ma wypełnienie i oznaczenie semantyczne. Wszystkie kroki pozostają dostępne do przeglądu.
- Wyraźny przycisk na dole panelu prowadzi przez typowe etapy. Po sprawdzeniu projektu główna akcja
  eksportu to **Pobierz paczkę ZIP**. Pojedyncze pliki mają osobną sekcję.
- Nazwy widoków oznaczają sposób oglądania tego samego projektu. Wydruk i pliki korzystają z wyniku silnika.

## Kolor i typografia

Granatowy obszar kroków odróżnia nawigację od jasnego obszaru roboczego i białych formularzy. Niebieski
oznacza główną akcję i bieżący wybór. Komunikaty o blokadach i rzeczach do potwierdzenia korzystają ze stanów
semantycznych. Tryby podglądu nie zmieniają kolorów materiału. Inter Variable obsługuje etykiety, tekst i wymiary.
Wspólne tokeny są w `src/ui/styles.css`.

## Materiały

Próbki materiałów i scena korzystają z `boardAppearance`. Słoje biegną wzdłuż długości formatki, a ich skala
jest wyrażona w milimetrach. Dekory jednolite mają zróżnicowaną chropowatość i drobną fakturę pod światło.
Kolor i struktura dekoru na ekranie są orientacyjne. Dane do cięcia i zamówienia wynikają z katalogowego kodu.
