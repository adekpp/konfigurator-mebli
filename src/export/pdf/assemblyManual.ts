import type { Content, TableCell } from 'pdfmake/interfaces';
import type { AssemblyStep } from '@/core/assembly/types';
import { type AssemblyManualData, type ManualPart, TOOL_NAMES, WARNING_NAMES } from '../assemblyManualData';
import { assemblyIcon, hardwareGauge } from './assemblySymbols';
import { PDF_FONT_FAMILY, type PdfFontFiles } from './fonts';
import { renderPdf } from './renderPdf';
import { mmToPt } from './units';

export interface ManualImages {
  cover: Uint8Array<ArrayBuffer>;
  steps: Record<string, Uint8Array<ArrayBuffer>>;
  /** Nakładki w ramie ilustracji 2000 × 1500. */
  overlays?: Record<string, string>;
}

const ink = '#213b36';
const teal = '#176654';
const muted = '#4d655d';
const heading = (text: string): Content => ({ text, bold: true, fontSize: 20, color: ink, margin: [0, 0, 0, 8] });
const subhead = (text: string): Content => ({ text, bold: true, fontSize: 12, color: ink, margin: [0, 9, 0, 3] });
const page = (stack: Content[]): Content => ({ stack, pageBreak: 'before' });

function jpeg(bytes: Uint8Array): string {
  if (!bytes.length) throw new RangeError('Brak obrazu kroku montażu.');
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 0x4000) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 0x4000)));
  return `data:image/jpeg;base64,${btoa(chunks.join(''))}`;
}

function table(header: string[], rows: TableCell[][], widths: (number | '*')[]): Content {
  return {
    layout: 'lightHorizontalLines',
    margin: [0, 3, 0, 9],
    fontSize: 9,
    table: {
      widths,
      headerRows: 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      body: [header.map((text) => ({ text, bold: true, fillColor: ink, color: '#ffffff' })), ...rows],
    },
  };
}

function partPreview(part: ManualPart): Content {
  const scale = Math.min(34 / part.length, part.width ? 17 / part.width : Infinity);
  return {
    canvas: [
      {
        type: 'rect',
        x: 1,
        y: 1,
        w: part.length * scale,
        h: part.width ? part.width * scale : 1,
        color: '#e5eeea',
        lineColor: teal,
        lineWidth: 0.75,
      },
    ],
  };
}

function cover(data: AssemblyManualData): Content[] {
  const tools = [...new Set(data.steps.flatMap((step) => step.tools))];
  const icons: Content[] = [];
  for (let i = 0; i < tools.length; i += 2) {
    const cells = tools.slice(i, i + 2).map((tool) => ({
      width: 246,
      columns: [
        { width: 25, stack: [assemblyIcon(tool, 21)] },
        { width: '*', text: TOOL_NAMES[tool], fontSize: 9, margin: [3, 3, 0, 0] as [number, number, number, number] },
      ],
    }));
    icons.push({ columns: cells, margin: [0, 1, 0, 4] });
  }
  return [
    { text: 'INSTRUKCJA MONTAŻU', characterSpacing: 1, color: teal, bold: true },
    { text: data.name, fontSize: 25, bold: true, margin: [0, 7, 0, 3] },
    { text: 'Wymiary zewnętrzne mebli (szer. × wys. × gł.)', color: muted },
    ...data.furniture.map((unit) => ({
      text: `${unit.code}   ${unit.dimensions}${unit.uprightStation ? ' · montaż na stojąco' : ''}`,
      bold: true,
    })),
    { image: 'cover', fit: [490, 298], alignment: 'center', margin: [0, 6, 0, 5] },
    subhead('Przygotuj narzędzia'),
    ...icons,
    {
      columns: [
        { width: 38, stack: [assemblyIcon('lift', 32)] },
        {
          width: '*',
          text: data.furniture.some((u) => u.uprightStation)
            ? 'Zaplanuj pracę zespołu, stężenia i sprzęt do podparcia i przemieszczania korpusu.'
            : 'Zaplanuj pomoc drugiej osoby do obracania i stawiania korpusu.',
          margin: [0, 1, 0, 0],
        },
        { width: 38, stack: [assemblyIcon('wall', 32)] },
        {
          width: '*',
          text: 'Sprawdź podłoże i sposób zabezpieczenia mebla przed przewróceniem.',
          margin: [0, 1, 0, 0],
        },
      ],
      columnGap: 5,
      margin: [0, 12, 0, 0],
    },
  ];
}

function gaugeReference(): Content {
  const length = mmToPt(50);
  return {
    stack: [
      {
        canvas: [
          { type: 'line', x1: 0, y1: 4, x2: length, y2: 4, lineWidth: 0.6 },
          { type: 'line', x1: 0, y1: 0, x2: 0, y2: 8, lineWidth: 0.6 },
          { type: 'line', x1: length, y1: 0, x2: length, y2: 8, lineWidth: 0.6 },
        ],
      },
      { text: 'Odcinek kontrolny 50 mm', fontSize: 8, color: muted, margin: [0, 2, 0, 5] },
    ],
    margin: [0, 7, 0, 0],
  };
}

function illustration(image: string, svg: string | undefined, width: number): Content {
  const height = (width * 3) / 4;
  return {
    // Dwie kolumny zajmują ten sam prostokąt. Paginacja przenosi obraz i warstwę wektorową razem.
    columns: [
      { width, stack: [{ image, width, height }] },
      ...(svg ? [{ width, stack: [{ svg, width, height }] }] : []),
    ],
    columnGap: -width,
    margin: [0, 0, 0, 6],
  };
}

/** Długi spis ma jawnie oznaczoną kontynuację. Wykaz materiałów i oznaczenia sztuk pozostają kompletne. */
function listParts(added: string[], context: string[]) {
  const fields: { name: string; text: string }[] = [];
  for (const [name, parts] of [
    ['Części do zamontowania', added],
    ['Na rysunku', context],
  ] as const) {
    let line = '';
    for (const label of parts) {
      if (line && line.length + label.length > 84) {
        fields.push({ name, text: line });
        line = '';
      }
      line = line ? `${line} · ${label}` : label;
    }
    if (line) fields.push({ name, text: line });
  }
  return fields;
}

function stepPage(
  step: AssemblyStep,
  number: number,
  data: AssemblyManualData,
  image: string,
  svg: string | undefined,
  labels: Map<string, string>,
  hardware: Map<string, AssemblyManualData['hardware'][number]>,
  units: Map<string, string>,
): Content[] {
  const stepLabel = `Krok ${number} z ${data.steps.length}`;
  const added = step.parts.filter((p) => p.state === 'new').map((p) => labels.get(p.key) ?? p.key);
  const addedLabels = new Set(added);
  const context =
    step.action === 'inventory'
      ? []
      : step.camera.focus.map((k) => labels.get(k) ?? k).filter((l) => !addedLabels.has(l));
  const parts = listParts(added, context);
  const fittings = step.hardware.map((h) => {
    const item = hardware.get(h.itemId);
    return item ? `${h.qty} ${item.unit} · ${item.name}` : `${h.qty} × ${h.itemId}`;
  });
  const long = parts.length > 2 || step.instruction.length > 260 || fittings.length > 3;
  const printed = parts.slice(0, 5);
  const content: Content[] = [
    {
      columns: [
        { text: stepLabel, bold: true, color: teal, fontSize: 12 },
        { text: units.get(step.unitId) ?? step.unitId, alignment: 'right', bold: true, color: muted },
      ],
      margin: [0, 0, 0, 6],
    },
    heading(step.title),
    illustration(image, svg, long ? 433 : 493),
    { text: step.instruction, fontSize: 12, margin: [0, 0, 0, 5] },
  ];
  if (step.repeat > 1)
    content.push({
      text: `Wykonaj ×${step.repeat}. Podane ilości obejmują wszystkie powtórzenia.`,
      bold: true,
      color: teal,
    });
  if (added.length || fittings.length) content.push(subhead('Potrzebujesz'));
  for (const [i, field] of printed.entries()) {
    if (i === 0 || printed[i - 1]?.name !== field.name)
      content.push({ text: field.name, fontSize: 8, bold: true, color: muted, margin: [0, 3, 0, 1] });
    content.push({ text: field.text, fontSize: 9 });
  }
  if (parts.length > printed.length)
    content.push({ text: 'Dalsze etykiety na następnej stronie.', fontSize: 8, color: muted });
  if (fittings.length)
    content.push({
      text: [{ text: 'Okucia  ', bold: true }, fittings.join('  ·  ')],
      fontSize: 10,
      margin: [0, 5, 0, 1],
    });
  if (step.tools.length)
    content.push({
      text: `Narzędzia   ${step.tools.map((t) => TOOL_NAMES[t]).join(' · ')}`,
      margin: [0, 6, 0, 0],
      fontSize: 9,
      color: muted,
    });
  if (step.warnings.length)
    content.push({
      text: step.warnings.map((w) => WARNING_NAMES[w]).join(' '),
      bold: true,
      color: teal,
      margin: [0, 6, 0, 0],
    });
  const result = [page(content)];
  if (parts.length > printed.length)
    result.push(
      page([
        heading('Wykaz części – ciąg dalszy'),
        { text: stepLabel, color: teal, bold: true },
        table(
          ['Wykaz', 'Etykiety'],
          parts.slice(printed.length).map((p) => [p.name, p.text]),
          [122, '*'],
        ),
      ]),
    );
  return result;
}

export function createAssemblyManualPdf(
  fonts: PdfFontFiles,
  data: AssemblyManualData,
  images: ManualImages,
  creationDate: Date,
) {
  const content: Content[] = [
    ...cover(data),
    page([
      heading('Przygotowanie miejsca pracy'),
      ...data.furniture.flatMap((u) =>
        u.uprightStation
          ? [{ text: u.uprightStation, bold: true, margin: [0, 0, 0, 5] as [number, number, number, number] }]
          : [],
      ),
      {
        ul: [
          ...(data.furniture.some((u) => !u.uprightStation)
            ? [
                'Zostaw miejsce na rozłożenie części i obrót całej bryły. Zmierz wysokość pomieszczenia na drodze podnoszenia.',
                'Przygotuj równe, stabilne podparcie i osłoń podłogę. Przed obracaniem zdejmij luźne elementy.',
              ]
            : []),
          ...(data.furniture.some((u) => u.uprightStation && !u.rearDoors)
            ? [
                'Przy montażu pionowym dostarcz pojedyncze boki na stanowisko w pionie. Na stabilnych podporach przygotuj przestrzeń dla pracownika i narzędzi. Zamknij tył przed przemieszczeniem korpusu do ściany.',
              ]
            : []),
          ...(data.furniture.some((u) => u.uprightStation && u.rearDoors)
            ? [
                'Do montażu pionowego szafy dwustronnej przygotuj miejsce na pracę z obu stron. Ustaw boki na stabilnych podporach. Przed przenoszeniem usztywnij ramę bez pleców i utrzymaj jej stabilizację do zamocowania na miejscu.',
              ]
            : []),
          'Sprawdź etykiety, strony wierceń i obrzeża. Dopasuj wiertła i ogranicznik głębokości do kart wierceń.',
          'Przed wierceniem w ścianie sprawdź przebieg instalacji. Dobierz mocowania do rodzaju podłoża i instrukcji wybranych okuć.',
        ],
      },
      ...(data.warnings.length ? [subhead('Potwierdź przed rozpoczęciem'), { ul: data.warnings } as Content] : []),
      ...(data.frameManuals ?? []).map(({ title, url }) => ({
        stack: [
          { text: `Instrukcja producenta · ${title}`, bold: true },
          { text: url, link: url, color: teal, fontSize: 9 },
        ],
        margin: [0, 5, 0, 0] as [number, number, number, number],
      })),
    ]),
    page([
      heading(data.frameManuals?.length ? 'Wykaz formatek, tafli i odcinków' : 'Wykaz formatek i odcinków'),
      {
        text:
          'Każdy wiersz odpowiada jednej sztuce. Wymiary formatek podano jako długość × szerokość × grubość, a odcinków jako długość cięcia.' +
          (data.frameManuals?.length ? ' Dla tafli podano wysokość × szerokość × grubość.' : ''),
        color: muted,
      },
      table(
        ['Kształt', 'Etykieta', 'Część', 'Wymiary gotowe'],
        data.parts.map((p) => [partPreview(p), p.label, p.name, p.dimensions]),
        [42, 94, '*', 111],
      ),
    ]),
    page([
      heading('Wykaz okuć'),
      {
        text: 'Wydrukuj A4 w skali 100% i zmierz odcinek kontrolny. Porównaj okucie z wymiarem 1:1, a podpórkę z jej przekrojem. Obok wymiarów niektórych okuć są powiększone rysunki pokazujące ich wygląd.',
        color: muted,
      },
      gaugeReference(),
      table(
        ['Nazwa i kod', 'Ilość', 'Wymiary 1:1 i wygląd'],
        data.hardware.map((h) => [
          {
            stack: [
              { text: h.name, bold: true },
              { text: h.itemId, fontSize: 8, color: muted },
              ...(h.manufacturerCode ? [{ text: `Kod producenta: ${h.manufacturerCode}`, fontSize: 8 }] : []),
            ],
          },
          `${h.qty} ${h.unit}`,
          hardwareGauge(h),
        ]),
        ['*', 48, 188],
      ),
    ]),
  ];
  const imageRefs: Record<string, string> = { cover: jpeg(images.cover) };
  const imageIds = new Map<Uint8Array, string>([[images.cover, 'cover']]);
  const labels = new Map(data.parts.map((p) => [p.key, p.label]));
  const units = new Map(data.furniture.map((u) => [u.id, u.code]));
  const hardware = new Map(data.hardware.map((h) => [h.itemId, h]));
  for (const [index, step] of data.steps.entries()) {
    const bytes = images.steps[step.id];
    if (!bytes) throw new RangeError(`Brak ilustracji kroku ${index + 1}.`);
    const imageId = imageIds.get(bytes) ?? `s${index}`;
    if (!imageIds.has(bytes)) {
      imageRefs[imageId] = jpeg(bytes);
      imageIds.set(bytes, imageId);
    }
    content.push(...stepPage(step, index + 1, data, imageId, images.overlays?.[step.id], labels, hardware, units));
  }
  const checks: Content[] = [];
  for (const unit of data.furniture) {
    const numbers = (key: string) =>
      data.steps.flatMap((s, i) => (s.unitId === unit.id && s.titleKey === key ? [i + 1] : []));
    const anchors = numbers('assembly.anchor'),
      braces = numbers('assembly.stabilizeTwoSided'),
      adjust = numbers('assembly.adjustLeaf'),
      couples = numbers('assembly.couple');
    checks.push(subhead(unit.code), {
      ul: [
        'Sprawdź wypoziomowanie korpusu i stabilność podparcia.',
        anchors.length
          ? `Sprawdź mocowanie do ściany wykonane w ${anchors.length === 1 ? 'kroku' : 'krokach'} ${anchors.join(', ')}.`
          : braces.length
            ? `Sprawdź usztywnienie i zabezpieczenie szafy przed przewróceniem wykonane w kroku ${braces.join(', ')}.`
            : 'Przed użytkowaniem sprawdź sposób zabezpieczenia szafy przed przewróceniem.',
        ...(couples.length
          ? [`Sprawdź wszystkie połączenia korpusów wykonane w krokach ${couples.join(', ')} oraz stabilność zabudowy.`]
          : []),
        ...(adjust.length
          ? [
              `Po regulacji z ${adjust.length === 1 ? 'kroku' : 'kroków'} ${adjust.join(', ')} sprawdź płynny przesuw każdego skrzydła, pion i równe szczeliny.`,
            ]
          : []),
      ],
    });
  }
  content.push(page([heading('Kontrola po montażu'), ...checks]));
  return renderPdf(
    {
      pageSize: 'A4',
      pageMargins: [39, 33, 39, 34],
      defaultStyle: { font: PDF_FONT_FAMILY, fontSize: 10, color: ink },
      info: { title: 'Instrukcja montażu', creationDate },
      images: imageRefs,
      content,
      footer: (n, total) => ({
        columns: [{ text: 'Instrukcja montażu' }, { text: `${n} / ${total}`, alignment: 'right', width: 60 }],
        margin: [39, 6, 39, 0],
        fontSize: 8,
        color: muted,
      }),
    },
    fonts,
  );
}
