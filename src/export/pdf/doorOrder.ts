import type { Content, TableCell } from 'pdfmake/interfaces';
import { decimalForCutList } from '@/core/outputs/exporters/cutListTables';
import type { DoorOrderForm } from '../slidingDoorFiles';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';
import { renderPdf } from './renderPdf';
import { mmToPt } from './units';

export function createDoorOrderPdf(fonts: PdfFontFiles, order: DoorOrderForm, creationDate: Date) {
  const title = 'Zamówienie drzwi przesuwnych na wymiar';
  const content: Content[] = [
    { text: title, bold: true, fontSize: 22 },
    { text: order.project, fontSize: 14, margin: [0, 3, 0, 12] },
  ];
  for (const section of order.sections) {
    const widths = section.headers.length === 6 ? [90, '*', 80, 80, 65, 60] : [90, 50, 50, 80, 80, '*', 65];
    const headers: TableCell[] = section.headers.map((text) => ({
      text,
      bold: true,
      color: '#ffffff',
      fillColor: '#303b42',
    }));
    content.push(
      { text: section.title, bold: true, fontSize: 13, margin: [0, 8, 0, 4] },
      {
        layout: 'lightHorizontalLines',
        table: {
          widths,
          headerRows: 1,
          dontBreakRows: true,
          body: [
            headers,
            ...section.rows.map((row) =>
              row.map((cell) => (typeof cell === 'number' ? decimalForCutList(cell) : (cell ?? '—'))),
            ),
          ],
        },
      },
    );
  }
  if (order.warnings.length)
    content.push(
      { text: 'Do potwierdzenia', bold: true, fontSize: 13, margin: [0, 12, 0, 4] },
      { ul: [...order.warnings] },
    );
  return renderPdf(
    {
      pageSize: 'A4',
      pageOrientation: 'landscape',
      pageMargins: mmToPt(14),
      defaultStyle: { font: PDF_FONT_FAMILY, fontSize: 10 },
      info: { title, creationDate },
      content,
    },
    fonts,
  );
}
