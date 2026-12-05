import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

test('dobiera Quadro i Dynapro, pokazuje prowadnicę przy wysuwie i zamawia właściwe elementy', async ({ page }) => {
  test.setTimeout(75_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('combobox', { name: /^Wzorzec / }).selectOption('empty');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  for (const [label, value] of [
    ['Szerokość', '600'],
    ['Wysokość', '850'],
    ['Głębokość', '600'],
  ] as const) {
    const field = inspector.getByLabel(label, { exact: true });
    await field.fill(value);
    await field.press('Enter');
  }
  const openCell = async () => {
    await steps.getByRole('button', { name: 'Wnętrze', exact: true }).click();
    await page
      .getByRole('region', { name: 'Edytor wnętrza' })
      .getByRole('button', { name: /^Komora / })
      .first()
      .press('Enter');
  };
  await openCell();
  await inspector.getByRole('button', { name: 'Dodaj szuflady wewnętrzne' }).click();
  const systems = inspector.getByRole('combobox', { name: 'System szuflad' });
  const lengths = inspector.getByRole('combobox', { name: 'Długość prowadnic' });
  await systems.selectOption('hettich-quadro-v6');
  await lengths.selectOption('400');
  const fittingsStep = steps.getByRole('button', { name: 'Okucia', exact: true });
  await fittingsStep.click();
  const fittings = page.getByRole('region', { name: 'Lista okuć' });
  const openModel = fittings.getByRole('button', { name: /Obejrzyj w 3D.*Hettich Quadro.*400 mm/ });
  await openModel.click();
  const quadro = page.getByRole('dialog', { name: /Hettich Quadro.*400 mm/ });
  await expect(quadro).toContainText('9269755');
  await expect(quadro.locator('canvas')).toBeVisible();
  await page.keyboard.press('Escape');

  await openCell();
  await systems.selectOption('grass-dynapro-40');
  await expect(lengths).toHaveValue('auto');
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();
  await page.reload();
  await openCell();
  await expect(systems).toHaveValue('grass-dynapro-40');
  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: '3D', exact: true }).click();
  const scene = page.getByRole('region', { name: 'Podgląd 3D' });
  const toggle = scene.getByRole('button', { name: 'Pokaż okucia', exact: true });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await scene.getByRole('combobox', { name: 'Element modelu' }).selectOption({ label: 'SZ1-SF1-CZ' });
  const move = scene.getByRole('button', { name: 'Wysunięcie szuflady' });
  await move.press('Enter');
  await expect(move).toHaveAttribute('aria-pressed', 'true');

  await fittingsStep.click();
  const orderDownload = page.waitForEvent('download');
  await fittings.getByRole('button', { name: 'Okucia CSV' }).click();
  const order = await readFile(await (await orderDownload).path(), 'utf8');
  expect(order).toContain('F130107820');
  expect(order).toContain('F134117193');
  expect(order).not.toContain('9269755');

  await steps.getByRole('button', { name: 'Eksport', exact: true }).click();
  const packageDownload = page.waitForEvent('download', { timeout: 55_000 });
  await inspector.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click();
  const files = unzipSync(await readFile(await (await packageDownload).path()));
  const csv = files['04_okucia/lista_okuc.csv'];
  if (!csv) throw new Error('Brak wykazu okuć w paczce');
  expect(strFromU8(csv)).toContain('F134117193');
  for (const path of ['05_wiercenie/karty_wiercen.pdf', '06_montaz/instrukcja_montazu.pdf'])
    expect(strFromU8(files[path]?.slice(0, 5) ?? new Uint8Array())).toBe('%PDF-');
});
