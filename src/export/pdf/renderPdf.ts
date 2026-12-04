/**
 * Adapter pdfmake — jedyne miejsce, które importuje bibliotekę.
 *
 * Używamy buildu przeglądarkowego (`pdfmake/build/pdfmake.js`, pole `browser` pakietu) również w testach w Node,
 * więc test sprawdza ten sam kod, który działa w workerze. Build nie potrzebuje DOM ani `window` (spike #17).
 */
import pdfMake from 'pdfmake/build/pdfmake.js';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';

/** Dokumenty nie sięgają po zasoby z sieci ani z dysku — czcionki i obrazy dostają jako bajty (bez CDN). */
const denyAccess = (): boolean => false;
pdfMake.setUrlAccessPolicy(denyAccess);
// Build przeglądarkowy nie ma setLocalAccessPolicy(), ale pdfmake czyta to samo pole co wersja dla Node.
Object.assign(pdfMake, { localAccessPolicy: denyAccess });

/**
 * Składa PDF z definicji dokumentu pdfmake z czcionką Roboto z przekazanych bajtów.
 *
 * Zwraca zwykły `Uint8Array` z własnym `ArrayBuffer` dokładnej długości, który worker może przekazać
 * do głównego wątku bez kopiowania (`transfer`).
 */
export async function renderPdf(
  definition: TDocumentDefinitions,
  fonts: PdfFontFiles,
): Promise<Uint8Array<ArrayBuffer>> {
  pdfMake.setFonts({ [PDF_FONT_FAMILY]: { normal: fonts.regular, bold: fonts.bold } });
  const buffer = await pdfMake.createPdf(definition).getBuffer();
  return new Uint8Array(buffer);
}
