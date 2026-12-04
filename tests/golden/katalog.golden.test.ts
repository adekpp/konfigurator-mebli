/**
 * Pierwszy wynik złoty: raport pozycji katalogu bez potwierdzenia producenta. Ta sama lista trafi do README paczki
 * eksportu (ADR 0005), więc każda zmiana pozycji lub uwag ma być widoczna w przeglądzie.
 */
import { describe, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { expectGolden } from './harness';

function unverifiedReport(): string {
  const lines = ['Pozycje katalogu bez potwierdzenia producenta (verified: false)', ''];
  for (const id of defaultCatalog.unverified()) {
    const found = defaultCatalog.find(id);
    if (!found) throw new Error(`brak pozycji ${id}`);
    lines.push(`${id} [${found.section}] ${found.entry.name}`);
    lines.push(`  ${found.entry.remarks ?? '(brak uwag)'}`);
  }
  return `${lines.join('\n')}\n`;
}

describe('wyniki złote: katalog', () => {
  it('raport pozycji niezweryfikowanych', () => {
    expectGolden('katalog', 'niezweryfikowane.txt', unverifiedReport());
  });
});
