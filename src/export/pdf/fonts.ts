/**
 * Czcionka dokumentów PDF: Roboto 2.138 (Apache-2.0) z plików w `./fonts/` — bez CDN.
 *
 * Generator PDF dostaje bajty czcionek jako argument, więc ten sam kod działa w workerze (pliki pobierane
 * z originu aplikacji) i w testach w Node (pliki czytane z dysku). Pochodzenie plików: `./fonts/README.md`.
 */

/** Nazwa rodziny czcionki w definicjach dokumentów pdfmake. */
export const PDF_FONT_FAMILY = 'Roboto';

/** Zawartość plików TTF przekazywana do generatora PDF. */
export interface PdfFontFiles {
  readonly regular: Uint8Array;
  readonly bold: Uint8Array;
}

/**
 * Adresy plików czcionek dołączonych do aplikacji.
 *
 * Wzorzec `new URL('./…', import.meta.url)` z dosłowną ścieżką sprawia, że Vite kopiuje pliki do paczki
 * (z hashem w nazwie, także w buildzie workera), a w Node (Vitest) adres wskazuje plik na dysku.
 */
export const PDF_FONT_URLS: { readonly [K in keyof PdfFontFiles]: URL } = {
  regular: new URL('./fonts/Roboto-Regular.ttf', import.meta.url),
  bold: new URL('./fonts/Roboto-Bold.ttf', import.meta.url),
};

async function fetchBytes(url: URL): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Nie udało się wczytać czcionki ${url.pathname} (HTTP ${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/** Pobiera pliki czcionek z originu aplikacji (worker eksportu, przeglądarka). */
export async function fetchPdfFonts(urls = PDF_FONT_URLS): Promise<PdfFontFiles> {
  const [regular, bold] = await Promise.all([fetchBytes(urls.regular), fetchBytes(urls.bold)]);
  return { regular, bold };
}
