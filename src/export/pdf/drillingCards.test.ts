import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import type { Hole } from '@/core/engine/types';
import { decodeProjectJson } from '@/core/model/file';
import { drillingDocuments } from '@/drawings/drilling';
import { drillingFaces } from '@/drawings/drillingFaces';
import { createDrillingCardsPdf } from './drillingCards';
import { PDF_FONT_URLS } from './fonts';

const fonts = { regular: readFileSync(PDF_FONT_URLS.regular), bold: readFileSync(PDF_FONT_URLS.bold) };
const creationDate = new Date('2026-12-04T00:00:00Z');

function fixture(name: string, systemId?: string) {
  const file = new URL(`../../../fixtures/projects/${name}.json`, import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok) throw new Error(`Niepoprawny wzorzec ${name}.`);
  const project = systemId
    ? {
        ...decoded.project,
        units: decoded.project.units.map((unit) => ({
          ...unit,
          fronts: unit.fronts.map((front) => (front.kind === 'sliding' ? { ...front, systemId } : front)),
        })),
      }
    : decoded.project;
  return drillingDocuments(build(project, defaultCatalog), defaultCatalog, project.name);
}

async function pageTexts(bytes: Uint8Array<ArrayBuffer>) {
  const task = getDocument({ data: bytes, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const text: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      text.push(
        (await page.getTextContent()).items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/gu, ' ')
          .trim(),
      );
    }
    return text;
  } finally {
    await task.destroy();
  }
}

it.each(['R1a-szafa-przesuwna-2s', 'R1b-szafa-przesuwna-3s'])(
  'drukuje każdą kartę %s z osobnym układem wierceń i obrzeży',
  async (name) => {
    const data = fixture(name);
    const bytes = await createDrillingCardsPdf(fonts, data, creationDate);
    const pages = await pageTexts(bytes);
    const covers = pages.filter((text) => text.includes('KARTA WIERCEŃ'));
    expect(covers).toHaveLength(data.cards.length);
    const left = covers.find((text) => text.includes('SZ1-BL'));
    const right = covers.find((text) => text.includes('SZ1-BP'));
    expect(left).toMatch(/Oklejone krawędzie.*D1 — .*S1 — /);
    expect(right).toMatch(/Oklejone krawędzie.*D1 — .*S2 — /);
    const text = pages.join(' ');
    expect(text).toContain('odwróć płytę');
    expect(text).toMatch(/\d+ × co 32 mm/);
    expect(text).toContain('na wylot');
    expect(text).toContain('pogłębiacz Ø');
    expect(text).toContain('Bez otworów');
    const door = covers.find((page) => page.includes('SZ1-SK1-WP'));
    expect(door).toContain('Gniazda pod dolne wózki przygotuj według instrukcji Gemini 18');
    expect(door).not.toContain('Ta formatka nie wymaga wiercenia');
    expect(text).toContain('Do potwierdzenia przed wierceniem');
  },
);

it('drukuje obróbkę gniazd Focus II C jako osobne zlecenie na każdej karcie wypełnienia', async () => {
  const data = fixture('R1a-szafa-przesuwna-2s', 'sevroll-gemini-18-focus-ii');
  const cards = data.cards.filter(({ workshopNote }) => workshopNote?.includes('Focus II C'));
  expect(cards).toHaveLength(2);
  const pages = await pageTexts(await createDrillingCardsPdf(fonts, { ...data, cards, warnings: [] }, creationDate));
  expect(pages).toHaveLength(2);
  for (const [index, page] of pages.entries()) {
    expect(page).toContain(`SZ1-SK${index + 1}-WP`);
    expect(page).toContain('WD18C HI-TEC');
    expect(page).toContain('od tyłu (lico A)');
    expect(page).toContain('20191');
    expect(page).not.toContain('Tabela otworów');
  }
});

it('podaje lustrzane współrzędne lica B, wykonawcę i numer formatki na kolejnych stronach tabeli', async () => {
  const data = fixture('R1a-szafa-przesuwna-2s');
  const card = data.cards[0];
  if (!card) throw new Error('Brak formatki wzorcowej.');
  const { l, w } = card.pattern;
  const holes: Hole[] = Array.from({ length: 80 }, (_, i) => ({
    kind: 'hole',
    face: 'B',
    x: 10 + i * 20,
    y: w - 60,
    z: 0,
    dia: 4,
    depth: 8,
    purpose: 'Usługa testowa',
    by: 'service',
    cb: { dia: 8, depth: 2 },
  }));
  const pattern = { ...card.pattern, faces: drillingFaces(card.pattern, holes) };
  const bytes = await createDrillingCardsPdf(
    fonts,
    { ...data, cards: [{ ...card, pattern }], warnings: [] },
    creationDate,
  );
  const pages = await pageTexts(bytes);
  expect(pages.length).toBeGreaterThan(2);
  expect(pages[0]).toContain('Widok od strony B');
  expect(pages[0]).not.toContain('Widok od strony A');
  expect(pages[0]).toContain('Zacznij mierzyć od narożnika 0');
  const text = pages.join(' ');
  expect(text).toContain(`${l - 10} / ${w - 60}`);
  expect(text).toContain('Hurtownia');
  expect(text).toContain('pogłębiacz Ø8 mm (gł. 2 mm)');
  for (const page of pages.slice(1)) expect(page).toContain(`Tabela otworów · ${card.label}`);
});
