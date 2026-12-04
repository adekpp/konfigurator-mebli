import type { CanvasElement, Content } from 'pdfmake/interfaces';
import { type FasteningSymbol, fasteningGlyph } from '@/catalog/fasteningSymbols';
import type { AssemblyTool } from '@/core/assembly/types';
import { formatNumber } from '@/i18n/pl';
import type { ManualHardware } from '../assemblyManualData';
import { mmToPt } from './units';

const ink = '#176654';
const paths: Record<AssemblyTool | 'lift' | 'wall' | 'cap' | 'kit' | 'bracket' | 'socket', string> = {
  router: 'M3 25h26 M7 22h18v3H7z M10 22V10h12v12 M12 10V6h8v4 M6 18H3v-6h5 M24 18h5v-6h-5 M16 20v9',
  hex4: 'M6 4h4v19h17v4H6z',
  metalBits: 'M7 25V8l2-4 2 4v17z M7 11l4 4m-4 0 4 4 M17 25V8l3-5 3 5v17z M17 10l6 5m-6 0 6 5',
  handling: 'M4 27h24 M7 26V9h5v14h15 M15 18V7h10v11z M6 29h3 M23 29h3',
  tape: 'M6 24V10q0-5 5-5h7q5 0 5 5v10H13v4z M23 16h6v4h-6 M26 17v2 M10 15a4 4 0 1 1 8 0a4 4 0 1 1-8 0',
  pencil: 'M5 26l2-7L22 4l5 5L12 24z M8 18l6 5 M20 6l5 5',
  drill: 'M4 6h16l4 4-4 4h-7l-3 11H5l3-12H4z M24 10h6 M7 9h6',
  depthStop: 'M4 16h23l3 2-3 2H4 M12 11h7v14h-7z M15 8v5',
  drillGuide: 'M4 20l5-4h19v7H4z M9 15V8h12v8 M13 6v14 M17 6v14',
  driver: 'M6 26l-2-2 9-10 2 2z M13 13l9-10 6 6-10 9z M17 13l6-6',
  hammer: 'M5 25l12-15 3 3L8 28z M12 7l5-4 10 5-1 6-5 2-1-5z',
  level: 'M3 11h26v10H3z M9 13v6 M22 13v6 M14 16a2 2 0 1 1 4 0a2 2 0 1 1-4 0',
  wallDetector: 'M10 28V12q0-5 6-5t6 5v16z M14 17h4v4h-4z M13 4q3-3 6 0 M11 2q5-4 10 0',
  lift: 'M7 6a2 2 0 1 1 0 4a2 2 0 1 1 0-4 M25 6a2 2 0 1 1 0 4a2 2 0 1 1 0-4 M7 12v8l-3 7m3-7 4 7m-4-13 5 3 M25 12v8l-4 7m4-7 3 7m-3-13-5 3 M12 15h8v6h-8z',
  wall: 'M6 28V4m1 19h19v-7h-5v3H7m7-5 7-7m-5 0h5v5',
  cap: 'M4 22q2-12 12-12t12 12z M4 22h24',
  kit: 'M4 10l12-6 12 6v13l-12 6-12-6z M4 10l12 6 12-6 M16 16v13 M10 7l12 6',
  bracket: 'M7 4h5v17h14v5H7z M9 9v3 M18 24h3',
  socket: 'M5 8v13q11 13 22 0V8h-4v12q-7 9-14 0V8z',
};

/** Oryginalne piktogramy schematyczne. Wymiary kontrolne są rysowane oddzielnie. */
export function assemblyIcon(symbol: keyof typeof paths, size: number): Content {
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="${paths[symbol]}" fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    width: size,
    height: size,
  };
}

function picture(symbol: FasteningSymbol): Content {
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="36" viewBox="0 0 80 36">${fasteningGlyph(symbol, ink, '#c2d4d0')}</svg>`,
    width: 36,
  };
}

export function hardwareGauge(item: ManualHardware): Content {
  if (item.kind === 'drawerRunnerPair')
    return { text: 'Para prowadnic. Sprawdź symbol i długość na opakowaniu.', fontSize: 8 };
  if (item.kind === 'drawerComponent')
    return { text: 'Element systemowy. Sprawdź kod, stronę i komplet na liście okuć.', fontSize: 8 };
  if (item.kind === 'drawerMountingFixings')
    return { text: 'Dobierz osobno do kupionej pary, podparcia i grubości płyt.', fontSize: 8 };
  if (!item.gauge) {
    const type =
      item.kind === 'slidingKit'
        ? 'kit'
        : item.kind === 'cap'
          ? 'cap'
          : item.kind === 'bracket'
            ? 'bracket'
            : item.kind === 'railSupport'
              ? 'socket'
              : undefined;
    return { stack: [...(type ? [assemblyIcon(type, 20)] : []), { text: 'Brak wymiarów katalogowych', fontSize: 8 }] };
  }
  const { diameter, length, kind } = item.gauge;
  const d = mmToPt(diameter);
  if (length === undefined) {
    const bore = {
      canvas: [
        { type: 'ellipse' as const, x: d / 2 + 1, y: d / 2 + 1, r1: d / 2, r2: d / 2, lineColor: ink, lineWidth: 0.5 },
      ],
    };
    return {
      stack: [
        kind === 'camBore' || kind === 'boltPilot'
          ? {
              columns: [
                { width: d + 6, stack: [bore] },
                { width: 43, stack: [picture(kind === 'camBore' ? 'camHousing' : 'camBolt')] },
              ],
              columnGap: 6,
            }
          : bore,
        {
          text: `${kind === 'camBore' ? 'Gniazdo mimośrodu' : kind === 'boltPilot' ? 'Otwór pod gwint trzpienia' : 'Przekrój'} Ø${formatNumber(diameter)} mm`,
          fontSize: 8,
          margin: [0, 2, 0, 0],
        },
      ],
    };
  }
  const l = mmToPt(length);
  if (kind === 'woodDowel')
    return {
      stack: [
        {
          canvas: [
            { type: 'rect', x: 1, y: 1, w: l, h: d, lineWidth: 0.5, lineColor: ink },
            ...[0.25, 0.5, 0.75].map((fraction) => ({
              type: 'line' as const,
              x1: 2,
              x2: l,
              y1: 1 + d * fraction,
              y2: 1 + d * fraction,
              lineWidth: 0.3,
              lineColor: ink,
            })),
          ],
        },
        { text: `Ø${formatNumber(diameter)} × ${formatNumber(length)} mm`, fontSize: 8, margin: [0, 2, 0, 0] },
      ],
    };
  const vertical = l > 170;
  const p = (x: number, y: number) => (vertical ? { x: 1 + y, y: 1 + x } : { x: 1 + x, y: 1 + y });
  const tip = l - Math.min(kind === 'confirmat' ? d / 3 : d, l / 4);
  const neck = kind === 'nail' ? 0 : Math.min(l / 4, d * 1.5);
  const upper = [p(0, 0)];
  const lower = [p(0, d)];
  if (kind !== 'nail') {
    // Znaki graficzne gwintu, nie podziałka technologiczna. Wierzchołki pozostają w nominalnym Ø.
    const teeth = 6;
    for (let i = 0; i < teeth; i++) {
      const x = neck + (i * (tip - neck)) / teeth;
      upper.push(p(x, 0), p(x + (tip - neck) / (teeth * 2), d * 0.19));
      lower.push(p(x, d), p(x + (tip - neck) / (teeth * 2), d * 0.81));
    }
  }
  const canvas: CanvasElement[] = [
    {
      type: 'polyline',
      points: [...upper, p(tip, 0), p(l, d / 2), p(tip, d), ...lower.reverse(), p(0, 0)],
      lineWidth: 0.5,
      lineColor: ink,
      color: '#edf3ef',
    },
  ];
  return {
    stack: [
      kind === 'confirmat'
        ? {
            columns: [
              { width: l + 4, stack: [{ canvas }] },
              { width: 36, stack: [picture('confirmat')] },
            ],
            columnGap: 4,
          }
        : { canvas },
      { text: `Ø${formatNumber(diameter)} × ${formatNumber(length)} mm`, fontSize: 8, margin: [0, 2, 0, 0] },
    ],
  };
}
