/**
 * Budżet rozmiaru paczki (issue #12; plan, „Weryfikacja”: `pnpm build` + budżet rozmiaru).
 *
 * Uruchomienie po `pnpm build`: `pnpm size:check` (to samo co `node scripts/check-bundle-size.ts`; tylko składnia
 * „erasable”, bo Node 26 usuwa typy natywnie). Mierzy rozmiar po gzip (zlib, poziom domyślny — jak typowy serwer
 * HTTP; liczby różnią się o ok. 1% od raportu `vite build`, który kompresuje innym kodem):
 * - JS startowy: skrypty `<script src>` i `<link rel="modulepreload">` z `dist/index.html`, czyli chunk wejściowy
 *   razem z jego statycznymi importami (podział na chunki nie omija budżetu);
 * - suma JS: wszystkie pliki `.js` w `dist` (w praktyce `dist/assets`), także ładowane leniwie i workery.
 * kB = 1000 B, jak w raporcie `vite build`.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/**
 * Budżety w bajtach po gzip. Zmiana budżetu to świadoma decyzja: nowa wartość i pomiar w opisie PR.
 *
 * Edytor przed podłączeniem widoków #26/#27: 101,94 kB JS startowego, 145,11 kB łącznie.
 * Edytor z widokami: 102,11 kB startowego i 398,12 kB łącznie, w tym osobne 249,26 kB podglądu 3D.
 * Po dodaniu eksportu #24: 103,79 kB startowego i 429,71 kB łącznie. XLSX to osobny chunk 19,36 kB,
 * pobierany przy eksporcie. Budżet startowy pozostaje bez zmian.
 * Rozkrój i etykiety (#34): pierwszy używany przez UI worker PDF (pdfmake, ok. 342 kB gzip)
 * jest pobierany po wybraniu eksportu etykiet. Z nim i workerem rozkroju suma to ok. 796 kB.
 * Planer P0–P11 w M4 dodaje do logiki projektu opisy czynności i powiązania okuć. Po #39 całość to ok. 803 kB gzip.
 * Instrukcja A4 (#40) dodaje pobierane na żądanie projekcje z modelu 3D, nakładki wektorowe i skład stron PDF.
 * Podział mebla na bryły i nadstawki (#91) obejmuje edytor, łączniki, wspólną scenę i planer osadzania.
 * Po integracji z szufladami (#90) zmierzono ok. 832 kB łącznie oraz 75 kB na starcie.
 * Laguna RAMA/GAMA (#95) dodaje ramy i podziały skrzydeł w 2D i 3D, okucia oraz zamówienie dla szklarza.
 * Edytor wypełnień i generowanie dokumentów są ładowane na żądanie. Po integracji całość wynosi ok. 844 kB gzip.
 * TANDEMBOX M/K (#100) dodaje dobór części handlowych, kontrolę mocowań, geometrię i instrukcję.
 * Z plecami we wpuście (#107) zmierzono 75,92 kB na starcie i 852,51 kB łącznie. Formularz szuflad jest leniwy.
 * Montaż na stojąco (#101) z kontrolą prześwitów, wsuwania HDF i ilustracjami od tyłu daje ok. 856,6 kB łącznie.
 * Wyposażenie garderoby GTV (#103) dodaje cztery warianty, obliczanie ruchu i geometrię instrukcji.
 * Po integracji z montażem pionowym suma wynosi 862,37 kB, start 76,39 kB gzip.
 * Minifix 15 (#106) dodaje dobór złączy, wiercenia i sprawdzanie kolejności składania. Całość 866,62 kB.
 * Drzwi uchylne (#113) dodają dwa katalogi zawiasów, solver, obróbkę R3 i leniwy formularz. Całość ok. 875 kB.
 * Wzorce R5–R7, katalog nóżek i zewnętrzne fronty szuflad (#115), po R3/R4: 77,28 kB startu i 890,80 kB łącznie.
 */
export const BUDGETS: BundleBudgets = {
  initialJsGzip: 120_000,
  // Edytor i tekstury (#142), blaty (#144), zawiasy (#145) i szafa dwustronna (#148): ok. 923 kB gzip.
  // Układy drążków, sprawdzanie miejsca na ubrania i instrukcja montażu (#150): 925,71 kB gzip.
  // Sensys, uchwyty RAY i modele okuć na meblu oraz liście (#152): 930,33 kB gzip.
  // Prowadnice ukryte Quadro i Dynapro, skrzynki, obróbka i montaż (#153): 936,01 kB gzip.
  totalJsGzip: 938_000,
};

export interface BundleBudgets {
  /** Chunk wejściowy i jego statyczne importy (to, co przeglądarka pobiera na starcie). */
  readonly initialJsGzip: number;
  /** Wszystkie pliki JS paczki. */
  readonly totalJsGzip: number;
}

export interface JsAsset {
  /** Ścieżka względem `dist`, z ukośnikami `/`. */
  readonly file: string;
  readonly bytes: number;
  readonly gzipBytes: number;
  readonly initial: boolean;
}

export interface BundleReport {
  readonly initialJsGzip: number;
  readonly totalJsGzip: number;
  /** Przekroczenia budżetu i problemy z paczką — każdy wpis jest błędem. */
  readonly violations: readonly string[];
}

const TAG = /<(script|link)\b([^>]*)>/gi;
const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
/** Adres bezwzględny (`https://…`, `//cdn…`) — zasób spoza paczki. */
const EXTERNAL_URL = /^(?:[a-z][a-z\d+.-]*:)?\/\//i;

function parseAttributes(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const match of source.matchAll(ATTRIBUTE)) {
    const name = match[1];
    if (name !== undefined) attributes.set(name.toLowerCase(), match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attributes;
}

/** Adresy skryptów pobieranych na starcie (`<script src>` bez `nomodule` i `<link rel="modulepreload">`). */
export function findInitialScripts(html: string): string[] {
  const urls: string[] = [];
  for (const [, tag = '', source = ''] of html.matchAll(TAG)) {
    const attributes = parseAttributes(source);
    const isScript = tag.toLowerCase() === 'script' && !attributes.has('nomodule');
    const isPreload =
      tag.toLowerCase() === 'link' && /(?:^|\s)modulepreload(?:\s|$)/i.test(attributes.get('rel') ?? '');
    const url = isScript ? attributes.get('src') : isPreload ? attributes.get('href') : undefined;
    if (url && !urls.includes(url)) urls.push(url);
  }
  return urls;
}

/**
 * Przypisuje adresy z `index.html` do plików JS paczki (ścieżki względem `dist`). Adres pasuje do pliku, gdy kończy
 * się jego ścieżką — działa dla `base` = `/`, `./` i podkatalogu. `unresolved`: adresy zewnętrzne i bez pliku.
 */
export function resolveInitialFiles(
  jsFiles: readonly string[],
  initialUrls: readonly string[],
): { files: Set<string>; unresolved: string[] } {
  const files = new Set<string>();
  const unresolved: string[] = [];
  for (const url of initialUrls) {
    const path = url.split(/[?#]/)[0] ?? '';
    const file = EXTERNAL_URL.test(url)
      ? undefined
      : jsFiles.find((f) => path === f || path.endsWith(`/${f}`) || path === `./${f}`);
    if (file) files.add(file);
    else unresolved.push(url);
  }
  return { files, unresolved };
}

/** Rozmiar w kB po polsku, np. `83,75 kB`. */
export function formatKb(bytes: number): string {
  const value = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${value.format(bytes / 1000)} kB`;
}

/** Sumuje rozmiary i porównuje je z budżetami. */
export function evaluateBundle(assets: readonly JsAsset[], budgets: BundleBudgets): BundleReport {
  const sum = (list: readonly JsAsset[]): number => list.reduce((total, asset) => total + asset.gzipBytes, 0);
  const initialJsGzip = sum(assets.filter((a) => a.initial));
  const totalJsGzip = sum(assets);
  const violations: string[] = [];

  if (assets.length === 0) violations.push('brak plików JS w dist — czy `pnpm build` się wykonał?');
  else if (!assets.some((a) => a.initial)) violations.push('nie znaleziono chunku wejściowego w dist/index.html');
  if (initialJsGzip > budgets.initialJsGzip) {
    violations.push(`JS startowy ${formatKb(initialJsGzip)} przekracza budżet ${formatKb(budgets.initialJsGzip)}`);
  }
  if (totalJsGzip > budgets.totalJsGzip) {
    violations.push(`suma JS ${formatKb(totalJsGzip)} przekracza budżet ${formatKb(budgets.totalJsGzip)}`);
  }
  return { initialJsGzip, totalJsGzip, violations };
}

function listJsFiles(dir: string, root: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listJsFiles(full, root));
    else if (/\.m?js$/.test(entry.name)) files.push(relative(root, full).split(sep).join('/'));
  }
  return files.sort();
}

function percent(value: number, budget: number): string {
  return `${Math.round((value / budget) * 100)}%`;
}

function main(): number {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const indexHtml = join(dist, 'index.html');
  if (!existsSync(indexHtml)) {
    console.error('Brak dist/index.html — uruchom najpierw `pnpm build`.');
    return 2;
  }

  const jsFiles = listJsFiles(dist, dist);
  const { files: initialFiles, unresolved } = resolveInitialFiles(
    jsFiles,
    findInitialScripts(readFileSync(indexHtml, 'utf8')),
  );
  const assets = jsFiles.map((file): JsAsset => {
    const content = readFileSync(join(dist, file));
    return { file, bytes: content.length, gzipBytes: gzipSync(content).length, initial: initialFiles.has(file) };
  });
  const report = evaluateBundle(assets, BUDGETS);
  const violations = [
    ...unresolved.map((url) => `skrypt startowy „${url}” spoza paczki (zasoby z CDN są zabronione) albo bez pliku`),
    ...report.violations,
  ];

  const width = Math.max(0, ...assets.map((a) => a.file.length));
  console.log('Rozmiar plików JS w dist (gzip, zlib; * = JS startowy):');
  for (const a of assets) {
    console.log(
      `  ${a.initial ? '*' : ' '} ${a.file.padEnd(width)}  ${formatKb(a.bytes).padStart(12)}  gzip ${formatKb(a.gzipBytes).padStart(11)}`,
    );
  }
  console.log(
    `JS startowy: ${formatKb(report.initialJsGzip)} / budżet ${formatKb(BUDGETS.initialJsGzip)} ` +
      `(${percent(report.initialJsGzip, BUDGETS.initialJsGzip)})`,
  );
  console.log(
    `Suma JS:     ${formatKb(report.totalJsGzip)} / budżet ${formatKb(BUDGETS.totalJsGzip)} ` +
      `(${percent(report.totalJsGzip, BUDGETS.totalJsGzip)})`,
  );

  if (violations.length === 0) {
    console.log('OK: paczka mieści się w budżecie.');
    return 0;
  }
  console.error('BŁĄD: budżet rozmiaru paczki:');
  for (const v of violations) console.error(`  - ${v}`);
  console.error(
    'Jeśli wzrost jest zamierzony, podnieś budżet w scripts/check-bundle-size.ts i opisz pomiar w PR; ' +
      'w przeciwnym razie ładuj ciężkie moduły leniwie (import()).',
  );
  return 1;
}

if (import.meta.main) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`Błąd kontroli rozmiaru paczki: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
