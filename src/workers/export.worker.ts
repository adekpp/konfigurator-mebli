/**
 * Worker eksportu (moduł ES, comlink): generuje dokumenty poza głównym wątkiem (plan, „Wątki i stan”).
 *
 * Spike #17: na razie tylko arkusz kalibracyjny PDF. Czcionki pobiera raz z plików dołączonych do aplikacji
 * (ten sam origin, bez CDN) i trzyma w pamięci między zadaniami.
 */
import { expose, transfer } from 'comlink';
import type { ExportWorkerApi } from '@/export/exportWorkerApi';
import { createCalibrationSheetPdf } from '@/export/pdf/calibrationSheet';
import { fetchPdfFonts, type PdfFontFiles } from '@/export/pdf/fonts';

let fontsPromise: Promise<PdfFontFiles> | undefined;

function loadFonts(): Promise<PdfFontFiles> {
  fontsPromise ??= fetchPdfFonts().catch((error: unknown) => {
    // Nieudane pobranie nie może zablokować kolejnych prób.
    fontsPromise = undefined;
    throw error;
  });
  return fontsPromise;
}

const api: ExportWorkerApi = {
  async createCalibrationSheetPdf(options) {
    const pdf = await createCalibrationSheetPdf(await loadFonts(), options);
    return transfer(pdf, [pdf.buffer]);
  },
};

expose(api);
