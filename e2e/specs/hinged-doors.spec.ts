import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

test('przypisuje i usuwa front wybranej komory bez zmiany sąsiedniej', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r3');
  await page.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Wnętrze', exact: true }).click();
  const cells = page.getByRole('region', { name: 'Edytor wnętrza' }).getByRole('button', { name: /^Komora / });
  await cells.first().press('Enter');
  await page.getByRole('button', { name: 'Usuń front uchylny' }).click();
  await page.getByLabel('Obszar frontu').selectOption('n5');
  await page.getByRole('button', { name: 'Dodaj drzwi uchylne' }).click();
  await page.getByLabel('Skrzydła uchylne').selectOption('R');
  await expect(page.getByText(/SZ1-DU1 ·/)).toContainText('71B3550');
  await cells.nth(1).press('Enter');
  await expect(page.getByRole('button', { name: 'Dodaj drzwi uchylne' })).toBeVisible();
  await cells.first().press('Enter');
  await page.getByRole('button', { name: 'Usuń front uchylny' }).click();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(page.getByLabel('Skrzydła uchylne')).toHaveValue('R');
});

test('prowadzi od przekroczonej szerokości skrzydła do ustawień tego frontu na telefonie', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r3');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const interior = page.getByRole('region', { name: 'Edytor wnętrza' });
  const settings = page.getByRole('group', { name: 'Drzwi uchylne', exact: true });
  const leaves = settings.getByRole('combobox', { name: 'Skrzydła uchylne' });
  await steps.getByRole('button', { name: 'Wnętrze', exact: true }).click();
  await interior
    .getByRole('button', { name: /^Komora / })
    .first()
    .press('Enter');
  await leaves.selectOption('L');
  await steps.getByRole('button', { name: 'Podsumowanie', exact: true }).click();

  const issue = page.getByRole('listitem').filter({ hasText: /997\s*mm/ });
  await expect(issue).toContainText(/650\s*mm/);
  await expect(issue).toContainText(/Para lewa i prawa/i);
  await issue.getByRole('button', { name: 'Otwórz ustawienia drzwi' }).click();
  await expect(steps.getByRole('button', { name: 'Wnętrze', exact: true })).toHaveAttribute('aria-current', 'step');
  await expect(settings).toBeFocused();
  await expect(leaves).toBeInViewport();
  await expect(leaves).toHaveValue('L');
  await leaves.selectOption('pair');
  await steps.getByRole('button', { name: 'Podsumowanie', exact: true }).click();
  await expect(issue).toHaveCount(0);
});

test('zmienia osadzenie i zawiasy R3, zleca puszki hurtowni i pobiera paczkę z instrukcją', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r3');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const interior = async () => {
    await steps.getByRole('button', { name: 'Wnętrze', exact: true }).click();
    await page
      .getByRole('region', { name: 'Edytor wnętrza' })
      .getByRole('button', { name: /^Komora / })
      .first()
      .press('Enter');
  };
  await interior();
  await expect(page.getByLabel('Obszar frontu')).toHaveValue('n4');
  await page.getByLabel('System zawiasów').selectOption('gtv-echc-prestige');
  await page.getByLabel('Osadzenie frontu').selectOption('inset');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(page.getByLabel('Osadzenie frontu')).toHaveValue('overlay');
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();
  await page.reload();
  await interior();
  await expect(page.getByLabel('Osadzenie frontu')).toHaveValue('inset');
  await expect(page.getByLabel('System zawiasów').locator('option:checked')).toContainText('102°');
  // Wpuszczenie skrzydeł zabiera 20 mm. Obrys ramienia ECHC wymaga krótszych prowadnic.
  await page
    .getByRole('region', { name: 'Edytor wnętrza' })
    .getByRole('button', { name: /^Komora / })
    .nth(1)
    .press('Enter');
  await page.getByLabel('Długość prowadnic').selectOption('450');
  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: '3D', exact: true }).click();
  await page.getByRole('combobox', { name: 'Element modelu' }).selectOption({ label: 'SZ1-DU1' });
  await page.getByRole('button', { name: 'Otwórz / zamknij skrzydło' }).click();
  await steps.getByRole('button', { name: 'Eksport', exact: true }).click();
  await page.getByText('Ustawienia hurtowni', { exact: true }).click();
  await page.getByLabel('Hurtownia wierci puszki zawiasów Ø35').check();
  await page.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(page.getByRole('button', { name: 'Pobierz paczkę ZIP' })).toBeEnabled();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 70_000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const bytes = await readFile(await download.path());
  const files = unzipSync(bytes);
  const text = (path: string) => strFromU8(files[path] ?? new Uint8Array());
  const boards = Object.entries(files)
    .filter(([k]) => k.startsWith('01_hurtownia_plyt/') && k.endsWith('.csv'))
    .map(([, v]) => strFromU8(v))
    .join('\n');
  expect(boards).toContain('SZ1-DU1');
  expect(boards).toContain('puszka zawiasu');
  expect(boards).toContain('Ø35, gł. 12');
  const hardware = text('04_okucia/lista_okuc.csv');
  expect(hardware).toContain('ZM-ECHC07BEO');
  expect(hardware).toContain('UZ-RAY-128-20M');
  expect(JSON.parse(text('07_projekt/projekt.json')).project.cuttingService.services.cups).toBe(true);
  for (const path of ['06_montaz/instrukcja_montazu.pdf', '05_wiercenie/karty_wiercen.pdf'])
    expect(text(path).slice(0, 5)).toBe('%PDF-');
  const task = getDocument({ data: files['06_montaz/instrukcja_montazu.pdf'], verbosity: 0, useSystemFonts: false });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i);
      const content = await p.getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
      p.cleanup();
    }
    expect(pages.join('\n')).toContain('ZM-ECHC07BEO');
    expect(pages.join('\n')).toContain('102°');
  } finally {
    await task.destroy();
  }
  await info.attach('R3 po zmianie systemu', { body: bytes, contentType: 'application/zip' });
});
