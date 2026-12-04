import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

async function manualPages(bytes: Uint8Array) {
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
    return pages;
  } finally {
    await task.destroy();
  }
}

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
  await page.getByText('Ustawienia konstrukcji i montażu', { exact: true }).click();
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
  const pages = await manualPages(bytes);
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
});

test('importuje pionowy projekt HDF, sprawdza miejsce z prawej i pobiera pełną paczkę z instrukcją', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Udostępnij' }).click();
  const dialog = page.getByRole('dialog', { name: 'Projekt' });
  await dialog.locator('input[type="file"]').setInputFiles('fixtures/projects/M5-montaz-pionowy.json');
  await dialog.getByRole('button', { name: 'Otwórz kopię' }).click();
  const clearance = page.getByLabel('Wolne miejsce z prawej strony korpusu na stanowisku');
  await expect(clearance).toHaveValue('1556');
  await clearance.fill('1555');
  await clearance.press('Enter');
  await expect(page.getByText(/potrzeba 1556 mm, na stanowisku jest 1555 mm/u).first()).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(clearance).toHaveValue('1556');
  await page.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Eksport', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const archive = await readFile(await file.path());
  await info.attach('Dokumentacja pionowego montażu HDF', { body: archive, contentType: 'application/zip' });
  const entries = unzipSync(archive);
  const manual = entries['06_montaz/instrukcja_montazu.pdf'];
  const hardware = entries['04_okucia/lista_okuc.csv'];
  if (!manual || !hardware) throw Error('Brak instrukcji lub zestawienia okuć.');
  expect(strFromU8(hardware)).not.toContain('gwozdz-1.2x16');
  const pages = await manualPages(manual);
  const insert = pages.findIndex((p) => p.includes('Wsuń plecy'));
  expect(insert).toBeGreaterThan(1);
  expect(pages[insert]).toContain('1556 mm poza prawym bokiem');
  expect(pages[insert]).toContain('widok od tyłu');
  expect(pages[insert + 1]).toContain('Zamknij korpus prawym bokiem');
  expect(pages.join(' ')).not.toMatch(/Przybij plecy|Obróć korpus frontem w dół/u);
});
