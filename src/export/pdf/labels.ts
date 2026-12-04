import type { Content, TableCell } from 'pdfmake/interfaces';
import { decimalForCutList } from '@/core/outputs/exporters/cutListTables';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';
import type { PanelLabel } from './labelsData';
import { renderPdf } from './renderPdf';
import { mmToPt } from './units';

function labelCell(panel: PanelLabel): TableCell {
  const size = (l: number, w: number) => `${decimalForCutList(l)} × ${decimalForCutList(w)} mm`;
  return {
    margin: [6, 4, 6, 3],
    stack: [
      { text: panel.label, fontSize: 14, bold: true },
      { text: panel.name, fontSize: 10, margin: [0, 0, 0, 2] },
      panel.material,
      `Do cięcia: ${size(panel.cutL, panel.cutW)}`,
      `Gotowa: ${size(panel.l, panel.w)}`,
      `Słoje: ${panel.grain ? 'wzdłuż długości' : 'bez kierunku'}`,
      ...(panel.bands.length ? panel.bands : ['Bez obrzeży']),
      ...(panel.notes ? [panel.notes] : []),
    ],
  };
}

/** Arkusze A4 do wycięcia: po jednej etykiecie na sztukę, także dla pozycji zgrupowanych na liście formatek. */
export function createLabelsPdf(
  fonts: PdfFontFiles,
  panels: readonly PanelLabel[],
  creationDate: Date,
): Promise<Uint8Array<ArrayBuffer>> {
  const labels = panels.map(labelCell);
  const pairs: TableCell[][] = [];
  for (let index = 0; index < labels.length; index += 2) {
    const pair = labels.slice(index, index + 2);
    if (pair.length === 1) pair.push({ text: '', border: [false, false, false, false] });
    pairs.push(pair);
  }
  const title = 'Etykiety formatek';
  const content: Content = pairs.length
    ? {
        table: { widths: ['*', '*'], dontBreakRows: true, body: pairs },
        layout: {
          hLineWidth: () => 0.5,
          vLineWidth: () => 0.5,
          hLineColor: () => '#999999',
          vLineColor: () => '#999999',
        },
      }
    : 'Brak formatek do wydruku.';
  return renderPdf(
    {
      pageSize: 'A4',
      pageMargins: mmToPt(10),
      defaultStyle: { font: PDF_FONT_FAMILY, fontSize: 9 },
      info: { title, creationDate },
      content,
    },
    fonts,
  );
}
