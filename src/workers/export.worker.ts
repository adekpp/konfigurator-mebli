/**
 * Worker eksportu (moduł ES, comlink): generuje dokumenty poza głównym wątkiem (plan, „Wątki i stan”).
 *
 * Czcionki PDF pobiera raz z plików dołączonych do aplikacji
 * (ten sam origin, bez CDN) i trzyma w pamięci między zadaniami.
 */
import { expose, transfer } from 'comlink';
import type { ExportWorkerApi } from '@/export/exportWorkerApi';
import { composePackageZip } from '@/export/packageZip';
import { createCalibrationSheetPdf } from '@/export/pdf/calibrationSheet';
import { createDoorOrderPdf } from '@/export/pdf/doorOrder';
import { createDrillingCardsPdf } from '@/export/pdf/drillingCards';
import { createDrillingTemplatesPdf } from '@/export/pdf/drillingTemplates';
import { fetchPdfFonts, type PdfFontFiles } from '@/export/pdf/fonts';
import { createLabelsPdf } from '@/export/pdf/labels';
import { createNestingPdf } from '@/export/pdf/nesting';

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
  async createProjectPackage({ plan, assets, creationDate, labels, nesting, doorOrder, drilling }) {
    const fonts = await loadFonts();
    const documents = {
      labelsPdf: () => createLabelsPdf(fonts, labels, creationDate),
      nestingPdf: () => createNestingPdf(fonts, nesting, creationDate),
      doorOrderPdf: () => createDoorOrderPdf(fonts, doorOrder, creationDate),
      drillingCardsPdf: () => createDrillingCardsPdf(fonts, drilling, creationDate),
      drillingTemplatesPdf: () => createDrillingTemplatesPdf(fonts, drilling, creationDate),
    };
    for (const [asset, generate] of Object.entries(documents)) {
      const key = asset as keyof typeof documents;
      if (plan.binaries.includes(key)) assets[key] = await generate();
    }
    const zip = composePackageZip(plan, assets);
    return transfer(zip, [zip.buffer]);
  },
  async createCalibrationSheetPdf(options) {
    const pdf = await createCalibrationSheetPdf(await loadFonts(), options);
    return transfer(pdf, [pdf.buffer]);
  },
  async createLabelsPdf(panels, creationDate) {
    const pdf = await createLabelsPdf(await loadFonts(), panels, creationDate);
    return transfer(pdf, [pdf.buffer]);
  },
  async createDoorOrderPdf(order, creationDate) {
    const pdf = await createDoorOrderPdf(await loadFonts(), order, creationDate);
    return transfer(pdf, [pdf.buffer]);
  },
  async createDrillingPdf(kind, data, creationDate) {
    const generate = kind === 'cards' ? createDrillingCardsPdf : createDrillingTemplatesPdf;
    const pdf = await generate(await loadFonts(), data, creationDate);
    return transfer(pdf, [pdf.buffer]);
  },
};

expose(api);
