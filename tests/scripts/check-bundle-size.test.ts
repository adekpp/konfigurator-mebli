/**
 * Testy budżetu rozmiaru paczki (scripts/check-bundle-size.ts, issue #12) — czysta logika, bez `pnpm build`.
 */
import { describe, expect, it } from 'vitest';
import {
  type BundleBudgets,
  evaluateBundle,
  findInitialScripts,
  formatKb,
  type JsAsset,
  resolveInitialFiles,
} from '../../scripts/check-bundle-size';

/** Fragment `dist/index.html` w postaci generowanej przez `vite build`. */
const VITE_INDEX_HTML = `<!doctype html>
<html lang="pl">
  <head>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <title>Konfigurator mebli</title>
    <script type="module" crossorigin src="/assets/index-BqBclo0h.js"></script>
    <link rel="modulepreload" crossorigin href="/assets/vendor-three-Ab12Cd34.js">
    <link rel="stylesheet" crossorigin href="/assets/index-BxTnJ8dB.css">
  </head>
  <body><div id="root"></div></body>
</html>`;

const BUDGETS: BundleBudgets = { initialJsGzip: 100_000, totalJsGzip: 150_000 };

function asset(file: string, gzipBytes: number, initial: boolean): JsAsset {
  return { file, bytes: gzipBytes * 3, gzipBytes, initial };
}

describe('findInitialScripts', () => {
  it('zwraca chunk wejściowy i statyczne importy (modulepreload), bez CSS i ikon', () => {
    expect(findInitialScripts(VITE_INDEX_HTML)).toEqual([
      '/assets/index-BqBclo0h.js',
      '/assets/vendor-three-Ab12Cd34.js',
    ]);
  });

  it('obsługuje atrybuty w apostrofach i bez cudzysłowów, pomija skrypty bez src i nomodule', () => {
    const html = `<script type=module src='./assets/a.js'></script>
      <script>window.x = 1</script>
      <script nomodule src="/assets/legacy.js"></script>
      <LINK REL="modulepreload" HREF=/assets/b.js>`;
    expect(findInitialScripts(html)).toEqual(['./assets/a.js', '/assets/b.js']);
  });

  it('nie dubluje adresów', () => {
    const html = '<script type="module" src="/assets/a.js"></script><link rel="modulepreload" href="/assets/a.js">';
    expect(findInitialScripts(html)).toEqual(['/assets/a.js']);
  });
});

describe('resolveInitialFiles', () => {
  const jsFiles = ['assets/index-BqBclo0h.js', 'assets/vendor-three-Ab12Cd34.js', 'assets/export-Zz99.js'];

  it('przypisuje adresy do plików niezależnie od `base`', () => {
    const result = resolveInitialFiles(jsFiles, [
      '/assets/index-BqBclo0h.js',
      './assets/vendor-three-Ab12Cd34.js',
      '/konfigurator/assets/export-Zz99.js?v=1',
    ]);
    expect([...result.files].sort()).toEqual([...jsFiles].sort());
    expect(result.unresolved).toEqual([]);
  });

  it('zgłasza adresy zewnętrzne (CDN) i bez pliku w paczce', () => {
    const result = resolveInitialFiles(jsFiles, [
      'https://cdn.example.com/react.js',
      '//cdn.example.com/three.js',
      '/assets/missing.js',
    ]);
    expect(result.files.size).toBe(0);
    expect(result.unresolved).toEqual([
      'https://cdn.example.com/react.js',
      '//cdn.example.com/three.js',
      '/assets/missing.js',
    ]);
  });

  it('nie myli plików o wspólnym przyrostku nazwy', () => {
    const result = resolveInitialFiles(['assets/a.js', 'assets/data.js'], ['/assets/data.js']);
    expect([...result.files]).toEqual(['assets/data.js']);
  });
});

describe('evaluateBundle', () => {
  it('paczka w budżecie nie ma naruszeń', () => {
    const report = evaluateBundle(
      [asset('assets/index.js', 84_000, true), asset('assets/lazy.js', 30_000, false)],
      BUDGETS,
    );
    expect(report).toEqual({ initialJsGzip: 84_000, totalJsGzip: 114_000, violations: [] });
  });

  it('JS startowy liczy chunk wejściowy razem ze statycznymi importami', () => {
    const report = evaluateBundle(
      [asset('assets/index.js', 60_000, true), asset('assets/vendor.js', 50_000, true)],
      BUDGETS,
    );
    expect(report.initialJsGzip).toBe(110_000);
    expect(report.violations).toEqual(['JS startowy 110,00 kB przekracza budżet 100,00 kB']);
  });

  it('zgłasza przekroczenie sumy JS (chunki leniwe też się liczą)', () => {
    const report = evaluateBundle(
      [asset('assets/index.js', 90_000, true), asset('assets/pdf.js', 70_000, false)],
      BUDGETS,
    );
    expect(report.violations).toEqual(['suma JS 160,00 kB przekracza budżet 150,00 kB']);
  });

  it('wartość równa budżetowi jest dozwolona', () => {
    expect(evaluateBundle([asset('assets/index.js', 100_000, true)], BUDGETS).violations).toEqual([]);
  });

  it('brak plików JS lub chunku wejściowego jest błędem', () => {
    expect(evaluateBundle([], BUDGETS).violations).toEqual(['brak plików JS w dist — czy `pnpm build` się wykonał?']);
    expect(evaluateBundle([asset('assets/lazy.js', 1_000, false)], BUDGETS).violations).toEqual([
      'nie znaleziono chunku wejściowego w dist/index.html',
    ]);
  });
});

describe('formatKb', () => {
  it.each([
    [84_610, '84,61 kB'],
    [120_000, '120,00 kB'],
    [999, '1,00 kB'],
  ])('%d B → %s', (bytes, expected) => {
    expect(formatKb(bytes)).toBe(expected);
  });
});
