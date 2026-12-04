/**
 * Jednostki dokumentów PDF.
 *
 * Punkt PDF (pt) to 1/72 cala, a cal ma dokładnie 25,4 mm. Szablony 1:1 drukują się w skali rzeczywistej tylko
 * wtedy, gdy każdy wymiar w mm przeliczamy wzorem mm·72/25,4 (plan, „Stos technologiczny” i „Szablony wiercenia 1:1”).
 */

/** Punkty PDF na cal. */
export const PT_PER_INCH = 72;

/** Milimetry na cal (definicja cala międzynarodowego). */
export const MM_PER_INCH = 25.4;

/**
 * Przelicza milimetry na punkty PDF: mm·72/25,4.
 *
 * Bez zaokrąglania — pdfkit zapisuje współrzędne z dokładnością 10⁻⁶ pt, co daje błąd poniżej 10⁻⁶ mm.
 */
export function mmToPt(mm: number): number {
  return (mm * PT_PER_INCH) / MM_PER_INCH;
}

/** Strona A4 (210 × 297 mm) w punktach — tak jak `pageSize: 'A4'` w pdfmake: 595,28 × 841,89 pt. */
export const A4_PT = { width: 595.28, height: 841.89 } as const;
