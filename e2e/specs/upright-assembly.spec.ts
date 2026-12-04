import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('przełącza niski R1a na pionowy montaż i drukuje go od strony tyłu', async ({ page }, info) => {
  test.setTimeout(75_000);
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Wymiary i korpus', exact: true }).click();
  async function measure(label: string, value: number) {
    const field = page.getByLabel(label, { exact: true });
    await field.fill(String(value));
    await field.press('Enter');
  }
  await measure('Wysokość sufitu (opcjonalna)', 2375);
  await page.getByLabel('Sposób montażu').selectOption('upright');
  await measure('Wolne miejsce z lewej strony korpusu na stanowisku', 200);
  await measure('Wolne miejsce z prawej strony korpusu na stanowisku', 200);
  await measure('Wolne miejsce za korpusem na stanowisku', 599);
  await measure('Miejsce potrzebne osobie i narzędziom do pracy z tyłu', 600);
  await measure('Miejsce potrzebne do wkręcenia łącznika z narzędziem', 75);
  await measure('Prześwit nad wieńcem potrzebny do zamocowania kątownika przy ścianie', 75);
  await page.getByLabel(/Sprawdzono podpory i stężenia/u).check();
  await expect(page.getByText(/Za korpusem masz 599 mm/u).first()).toBeVisible();
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const zone = page.getByRole('region', { name: 'Paczka projektu' });
  const manual = zone.getByRole('button', { name: 'Pobierz instrukcję montażu PDF' });
  await expect(manual).toBeDisabled();
  await expect(zone.getByRole('button', { name: 'Pobierz paczkę ZIP' })).toBeEnabled();
  await nav.getByRole('button', { name: 'Wymiary i korpus', exact: true }).click();
  await measure('Wolne miejsce za korpusem na stanowisku', 600);
  await page.getByLabel('Sposób montażu').selectOption('tilt');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(page.getByLabel('Sposób montażu')).toHaveValue('upright');
  await expect(page.getByLabel('Wolne miejsce za korpusem na stanowisku')).toHaveValue('600');
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), manual.click()]);
  const bytes = await readFile(await file.path());
  await info.attach('R1a na stojąco', { body: bytes, contentType: 'application/pdf' });
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const sheet = await doc.getPage(i);
      const text = (await sheet.getTextContent()).items
        .map((t) => ('str' in t ? t.str : ''))
        .join(' ')
        .replace(/\s+/gu, ' ');
      if (/Krok \d+ z \d+/u.test(text))
        expect((await sheet.getOperatorList()).fnArray).toContain(OPS.paintImageXObject);
      pages.push(text);
    }
    expect(pages[0]).toContain('montaż na stojąco');
    expect(pages[1]).toContain('sufit 2375 mm');
    const order = [
      'Ustaw i ustabilizuj lewy bok w pionie',
      'Wyrównaj przekątne',
      'Przybij plecy',
      'Przemieść usztywniony korpus pionowo',
      'Zabezpiecz szafę przed przewróceniem',
    ];
    const indices = order.map((s) => pages.findIndex((p) => p.includes(s)));
    expect(indices.every((i) => i > 0)).toBe(true);
    expect(indices).toEqual(indices.toSorted((a, b) => a - b));
    expect(pages.find((p) => p.includes('Przybij plecy'))).toContain('widok od tyłu');
    expect(pages.join(' ')).not.toContain('Obróć korpus frontem w dół');
  } finally {
    await task.destroy();
  }
});
