import type { Content, TableCell } from 'pdfmake/interfaces';
import { decimalForCutList as decimal } from '@/core/outputs/exporters/cutListTables';
import type { MaterialLayout } from '@/nesting/materials';
import type { NestingRect, NestingSheet } from '@/nesting/nester';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';
import { renderPdf } from './renderPdf';
import { A4_PT } from './units';

export interface NestingPdfData {
  projectName: string;
  profileName: string;
  layouts: readonly MaterialLayout[];
}

const MARGIN = 34;
const WIDTH = A4_PT.width - 2 * MARGIN;
const INK = '#243941';
const MUTED = '#50656c';
const title = 'Orientacyjny rozkrój płyt';

function dimensions(width: number, height: number) {
  return `${decimal(width)} × ${decimal(height)}`;
}

/** Obydwie osie mają tę samą skalę. Do SVG trafiają liczby, a pełne etykiety drukujemy w tabeli. */
function diagram(material: MaterialLayout, sheet: NestingSheet): Content {
  const scale = Math.min((WIDTH - 2) / material.sheetWidth, 365 / material.sheetHeight);
  const w = material.sheetWidth * scale;
  const h = material.sheetHeight * scale;
  const rect = (r: NestingRect, fill: string, stroke: string, weight: number) =>
    `<rect x="${1 + r.x * scale}" y="${1 + r.y * scale}" width="${r.width * scale}" height="${r.height * scale}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`;
  const { trim, sheetWidth, sheetHeight } = material;
  const shapes = [
    rect({ x: 0, y: 0, width: sheetWidth, height: sheetHeight }, '#bbc6c7', INK, 0.8),
    rect({ x: trim, y: trim, width: sheetWidth - 2 * trim, height: sheetHeight - 2 * trim }, '#ffffff', 'none', 0),
    ...sheet.waste.map((offcut) => rect(offcut, '#f4f3ef', '#a6a8a0', 0.3)),
  ];
  for (const [i, part] of sheet.placements.entries()) {
    shapes.push(rect(part, '#cfe2dc', '#315b54', 0.5));
    const number = String(i + 1);
    if (part.width * scale >= number.length * 6 + 3 && part.height * scale >= 11) {
      const cx = 1 + (part.x + part.width / 2) * scale;
      const cy = 1 + (part.y + part.height / 2) * scale;
      shapes.push(
        `<text x="${cx}" y="${cy + 3}" fill="${INK}" text-anchor="middle" font-family="Roboto" font-size="9">${number}</text>`,
      );
    }
  }
  for (const cut of sheet.cuts) {
    const x2 = cut.x + (cut.type === 'horizontal' ? cut.length : 0);
    const y2 = cut.y + (cut.type === 'vertical' ? cut.length : 0);
    shapes.push(
      `<line x1="${1 + cut.x * scale}" y1="${1 + cut.y * scale}" x2="${1 + x2 * scale}" y2="${1 + y2 * scale}" stroke="#804c37" stroke-width="0.55" stroke-dasharray="3 2"/>`,
    );
  }
  const width = w + 2;
  const height = h + 2;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${shapes.join('')}</svg>`,
    width,
    height,
    margin: [0, 9, 0, 5],
  };
}

function table(header: string[], widths: (number | '*')[], rows: TableCell[][]): Content {
  return {
    layout: 'lightHorizontalLines',
    margin: [0, 5, 0, 0],
    table: {
      widths,
      headerRows: 1,
      dontBreakRows: true,
      body: [header.map((text) => ({ text, bold: true, color: INK, fillColor: '#eaf0ed' })), ...rows],
    },
  };
}

function heading(data: NestingPdfData, material: MaterialLayout, subtitle: string): Content[] {
  return [
    { text: title, fontSize: 10, color: MUTED, bold: true },
    { text: material.name, fontSize: 19, bold: true, margin: [0, 3, 0, 2] },
    {
      text: `${material.boardId}  ·  grubość ${decimal(material.thickness)} mm  ·  ${subtitle}`,
      bold: true,
      fontSize: 11,
    },
    { text: `Projekt: ${data.projectName}\nProfil hurtowni: ${data.profileName}`, margin: [0, 6, 0, 4] },
    {
      text: `Arkusz brutto ${dimensions(material.sheetWidth, material.sheetHeight)} mm  ·  okrawanie ${decimal(material.trim)} mm z każdej strony  ·  rzaz ${decimal(material.kerf)} mm`,
    },
  ];
}

function sheetPage(data: NestingPdfData, material: MaterialLayout, sheet: NestingSheet, index: number): Content[] {
  return [
    ...heading(data, material, `Arkusz ${index + 1} z ${material.sheets.length}`),
    ...(material.unplaced.length
      ? [
          {
            text: `Poza arkuszami tego materiału: ${material.unplaced.length}. Etykiety podano w wykazie nieumieszczonych formatek.`,
            bold: true,
            margin: [0, 4, 0, 0],
          } satisfies Content,
        ]
      : []),
    diagram(material, sheet),
    {
      text: 'Zielone pola – formatki, jasnoszare – pozostałości, ciemna obwódka – okrawanie. Linie przerywane wyznaczają cięcia.',
      color: MUTED,
      fontSize: 8,
    },
    { text: 'Formatki na arkuszu', bold: true, fontSize: 13, margin: [0, 10, 0, 2] },
    {
      text: 'Położenie od lewego górnego narożnika brutto: X w prawo wzdłuż arkusza, Y w dół. Wymiary po uwzględnieniu obrotu.',
      fontSize: 8,
      color: MUTED,
    },
    table(
      ['Nr', 'Etykieta', 'Wymiar X × Y (mm)', 'X (mm)', 'Y (mm)', 'Obrót'],
      [23, '*', 109, 55, 55, 38],
      sheet.placements.map((part, i) => [
        String(i + 1),
        part.label,
        dimensions(part.width, part.height),
        decimal(part.x),
        decimal(part.y),
        part.rotated ? '90°' : '0°',
      ]),
    ),
  ];
}

/** Rysuje przekazany wynik workera rozkroju; nie uruchamia drugiego algorytmu pakowania. */
export function createNestingPdf(
  fonts: PdfFontFiles,
  data: NestingPdfData,
  creationDate: Date,
): Promise<Uint8Array<ArrayBuffer>> {
  const content: Content[] = [];
  function addPage(stack: Content[]) {
    content.push({ stack, ...(content.length ? { pageBreak: 'before' as const } : {}) });
  }
  for (const material of data.layouts) {
    for (const [i, sheet] of material.sheets.entries()) addPage(sheetPage(data, material, sheet, i));
    if (material.unplaced.length) {
      addPage([
        ...heading(data, material, `Nieumieszczone formatki (${material.unplaced.length})`),
        { text: 'Poniższe sztuki pozostają poza obliczonym rozkrojem tego materiału.', margin: [0, 9, 0, 3] },
        table(
          ['Etykieta', 'Wymiar do cięcia (mm)', 'Kierunek słojów'],
          ['*', 145, 145],
          material.unplaced.map((part) => [
            part.label,
            dimensions(part.width, part.height),
            part.grainLocked ? 'Wzdłuż długości' : 'Bez kierunku',
          ]),
        ),
      ]);
    }
  }
  if (!content.length)
    addPage([
      { text: title, fontSize: 19, bold: true },
      `Projekt: ${data.projectName}`,
      `Profil hurtowni: ${data.profileName}`,
      'Brak formatek do rozkroju.',
    ]);
  return renderPdf(
    {
      pageSize: 'A4',
      pageMargins: [MARGIN, 30, MARGIN, 33],
      defaultStyle: { font: PDF_FONT_FAMILY, color: INK, fontSize: 9 },
      info: { title, creationDate },
      content,
      footer: (n, count) => ({
        text: `${n} / ${count}`,
        alignment: 'right',
        color: MUTED,
        fontSize: 8,
        margin: [0, 8, MARGIN, 0],
      }),
    },
    fonts,
  );
}
