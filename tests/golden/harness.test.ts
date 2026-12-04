import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ACTUAL_SUFFIX, expectGolden } from './harness';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'wzorce-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function goldenPath(fixture: string, file: string): string {
  return join(root, fixture, file);
}

function writeGolden(fixture: string, file: string, content: string): void {
  mkdirSync(join(root, fixture), { recursive: true });
  writeFileSync(goldenPath(fixture, file), content, 'utf8');
}

describe('harness wyników złotych (przykładowy plik w katalogu tymczasowym)', () => {
  it('zgodny wynik przechodzi i usuwa nieaktualny plik .actual', () => {
    writeGolden('R1a', 'formatki.csv', 'Lp;Nazwa\r\n1;Bok\r\n');
    writeFileSync(goldenPath('R1a', `formatki.csv${ACTUAL_SUFFIX}`), 'stary wynik', 'utf8');

    expectGolden('R1a', 'formatki.csv', 'Lp;Nazwa\r\n1;Bok\r\n', root);

    expect(existsSync(goldenPath('R1a', `formatki.csv${ACTUAL_SUFFIX}`))).toBe(false);
  });

  it('różnica: zapisuje .actual, zgłasza błąd i nie zmienia wzorca', () => {
    writeGolden('R1a', 'okucia.txt', 'konfirmat 7×50: 40 szt\n');
    const before = statSync(goldenPath('R1a', 'okucia.txt')).mtimeMs;

    expect(() => expectGolden('R1a', 'okucia.txt', 'konfirmat 7×50: 41 szt\n', root)).toThrow(
      /Wynik różni się od wzorca[\s\S]*pnpm golden:diff/,
    );

    expect(readFileSync(goldenPath('R1a', 'okucia.txt'), 'utf8')).toBe('konfirmat 7×50: 40 szt\n');
    expect(statSync(goldenPath('R1a', 'okucia.txt')).mtimeMs).toBe(before);
    expect(readFileSync(goldenPath('R1a', `okucia.txt${ACTUAL_SUFFIX}`), 'utf8')).toBe('konfirmat 7×50: 41 szt\n');
  });

  it('brak wzorca: zapisuje .actual i zgłasza błąd, ale wzorca nie tworzy', () => {
    expect(() => expectGolden('R1b', 'diagnostyki.txt', 'shelf.sag\n', root)).toThrow(/Brak pliku wzorca/);

    expect(existsSync(goldenPath('R1b', 'diagnostyki.txt'))).toBe(false);
    expect(readFileSync(goldenPath('R1b', `diagnostyki.txt${ACTUAL_SUFFIX}`), 'utf8')).toBe('shelf.sag\n');
  });

  it('porównuje bajt po bajcie: CRLF ≠ LF, BOM ma znaczenie', () => {
    writeGolden('R1a', 'formatki.csv', '﻿Lp;Nazwa\r\n');

    expect(() => expectGolden('R1a', 'formatki.csv', '﻿Lp;Nazwa\n', root)).toThrow();
    expect(() => expectGolden('R1a', 'formatki.csv', 'Lp;Nazwa\r\n', root)).toThrow();
    expect(() => expectGolden('R1a', 'formatki.csv', '﻿Lp;Nazwa\r\n', root)).not.toThrow();
  });

  it('obsługuje podkatalogi wzorca i odrzuca ścieżki wychodzące poza katalog wzorców', () => {
    writeGolden('R1a/svg', 'przod.svg', '<svg/>');
    expect(() => expectGolden('R1a', 'svg/przod.svg', '<svg/>', root)).not.toThrow();

    expect(() => expectGolden('..', 'x.txt', 'x', root)).toThrow(/niedozwolona nazwa wzorca/);
    expect(() => expectGolden('R1a', '../x.txt', 'x', root)).toThrow(/niedozwolona ścieżka pliku/);
    expect(() => expectGolden('R1a', '/etc/x.txt', 'x', root)).toThrow(/niedozwolona ścieżka pliku/);
  });
});
