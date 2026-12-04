import { readFileSync, writeFileSync } from 'node:fs';

const font = readFileSync(new URL('../src/export/pdf/fonts/Roboto-Regular.ttf', import.meta.url));
const target = new URL('../src/drawings/font-metrics.json', import.meta.url);

function table(tag: string): number {
  const count = font.readUInt16BE(4);
  for (let index = 0; index < count; index++) {
    const record = 12 + index * 16;
    if (font.toString('ascii', record, record + 4) === tag) return font.readUInt32BE(record + 8);
  }
  throw new Error(`Brak tabeli fontu ${tag}`);
}

/** Bundlowane Roboto zawiera mapę Unicode w formacie 12 OpenType. */
function unicodeMap(): number {
  const cmap = table('cmap');
  const count = font.readUInt16BE(cmap + 2);
  for (let index = 0; index < count; index++) {
    const subtable = cmap + font.readUInt32BE(cmap + 8 + index * 8);
    if (font.readUInt16BE(subtable) === 12) return subtable;
  }
  throw new Error('Brak tablicy Unicode cmap w formacie 12');
}

const cmap = unicodeMap();
const groupCount = font.readUInt32BE(cmap + 12);
const hmtx = table('hmtx');
const longMetricCount = font.readUInt16BE(table('hhea') + 34);
const unitsPerEm = font.readUInt16BE(table('head') + 18);

function glyphIndex(codePoint: number): number {
  for (let index = 0; index < groupCount; index++) {
    const record = cmap + 16 + index * 12;
    const start = font.readUInt32BE(record);
    const end = font.readUInt32BE(record + 4);
    if (start <= codePoint && codePoint <= end) return font.readUInt32BE(record + 8) + codePoint - start;
  }
  throw new Error(`Brak glifu U+${codePoint.toString(16).toUpperCase()}`);
}

const supported = '0123456789,. -−\u00a0';
const widths: Record<string, number> = {};
for (const char of supported) {
  const index = Math.min(glyphIndex(char.charCodeAt(0)), longMetricCount - 1);
  widths[char] = font.readUInt16BE(hmtx + index * 4) / unitsPerEm;
}
writeFileSync(target, `${JSON.stringify(widths, null, 2)}\n`, 'utf8');
