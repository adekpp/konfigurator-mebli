import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('pobiera ilustrowaną instrukcję R1a i zachowuje produkcję przy blokadzie montażu', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const manualModules = new Set<string>();
  page.on('request', (request) => {
    const name = new URL(request.url()).pathname.split('/').at(-1) ?? '';
    if (/^assembly(?:Images|Manual)(?:Data|Client)?-.*\.js$/.test(name)) manualModules.add(name);
  });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const section = page.getByRole('region', { name: 'Paczka projektu' });
  const manual = section.getByRole('button', { name: 'Pobierz instrukcję montażu PDF' });
  const zip = section.getByRole('button', { name: 'Pobierz paczkę ZIP' });
  await expect(manual).toBeEnabled();
  expect(manualModules.size).toBe(0);
  const started = Date.now();
  const downloaded = page.waitForEvent('download');
  await manual.click();
  await expect(section.getByRole('progressbar', { name: 'Ilustracje montażowe' })).toBeVisible();
  const file = await downloaded;
  expect(file.suggestedFilename()).toBe('instrukcja_montazu.pdf');
  const bytes = await readFile(await file.path());
  const elapsed = Date.now() - started;
  await testInfo.attach('Instrukcja montażu R1a', { body: bytes, contentType: 'application/pdf' });
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: false });
  try {
    const pdf = await task.promise;
    const stepPages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const sheet = await pdf.getPage(n);
      const text = (await sheet.getTextContent()).items.map((item) => ('str' in item ? item.str : '')).join(' ');
      if (n === 1) expect(text).toContain('R1a');
      if (!/Krok\s+\d+\s+z\s+\d+/.test(text)) continue;
      stepPages.push(text);
      expect((await sheet.getOperatorList()).fnArray, `Brak obrazu kroku na stronie ${n}`).toContain(
        OPS.paintImageXObject,
      );
      sheet.cleanup();
    }
    expect(stepPages.length).toBeGreaterThan(20);
    expect(stepPages[0]).toContain('Sprawdź części');
    expect(stepPages.at(-1)).toContain('zaślepki');
    const rear = stepPages.findIndex((text) => text.includes('tylnym torze'));
    expect(rear).toBeGreaterThan(0);
    expect(stepPages.findIndex((text) => text.includes('przednim torze'))).toBeGreaterThan(rear);
    await testInfo.attach('Pomiar eksportu PDF', {
      body: JSON.stringify({
        elapsedMs: elapsed,
        bytes: bytes.length,
        pages: pdf.numPages,
        illustratedSteps: stepPages.length,
      }),
      contentType: 'application/json',
    });
  } finally {
    await task.destroy();
  }

  await nav.getByRole('button', { name: 'Wymiary i korpus', exact: true }).click();
  const ceiling = page.getByLabel('Wysokość sufitu (opcjonalna)');
  await ceiling.fill('2350');
  await ceiling.press('Enter');
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  await expect(manual).toBeDisabled();
  await expect(section).toContainText('SZ1 — Przy wysokości sufitu 2350 mm');
  await expect(zip).toBeEnabled();
  const [production] = await Promise.all([page.waitForEvent('download'), zip.click()]);
  const files = unzipSync(await readFile(await production.path()));
  expect(files['06_montaz/instrukcja_montazu.pdf']).toBeUndefined();
  expect(files['01_hurtownia_plyt/formatki.xlsx']).toBeTruthy();
  const readme = files['00_PRZECZYTAJ_MNIE.txt'];
  if (!readme) throw new Error('Brak README dla paczki bez instrukcji.');
  expect(strFromU8(readme)).toContain('SZ1 — Przy wysokości sufitu 2350 mm');
});
