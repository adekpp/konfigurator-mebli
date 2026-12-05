import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

test('projektuje szafę z dwiema stronami, zachowuje je w zapisie i pakuje oba zestawy', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  await inspector.getByRole('combobox', { name: /^Wzorzec / }).selectOption('empty');
  for (const [label, value] of [
    ['Szerokość', '1800'],
    ['Głębokość', '700'],
  ] as const) {
    const dimension = inspector.getByLabel(label, { exact: true });
    await dimension.fill(value);
    await dimension.press('Enter');
  }
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const doors = steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true });
  const sides = inspector.getByRole('group', { name: 'Strona szafy' });
  const front = sides.getByRole('button', { name: 'Przód', exact: true });
  const rear = sides.getByRole('button', { name: 'Tył', exact: true });
  const system = inspector.getByRole('combobox', { name: 'System i profil uchwytu' });
  await doors.click();
  await inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne', exact: true }).click();
  await rear.click();
  await inspector.getByRole('button', { name: 'Ustaw konstrukcję bez pleców' }).click();
  await inspector.getByRole('button', { name: 'Dodaj drzwi przesuwne z tyłu' }).click();
  await system.selectOption('sevroll-gemini-18-oaza');
  await expect(inspector.getByText(/Głębokość użytkowa wnętrza 510\s*mm/)).toBeVisible();
  await front.click();
  await expect(system).toHaveValue('sevroll-gemini-18');

  const banner = page.getByRole('banner');
  await expect(banner.getByRole('status')).toHaveText('Zapisano na tym urządzeniu');
  await page.reload();
  await doors.click();
  await rear.click();
  await expect(system).toHaveValue('sevroll-gemini-18-oaza');
  const scene = page.getByRole('region', { name: 'Podgląd 3D' });
  const rearCamera = scene.getByRole('button', { name: 'Kamera od tyłu' });
  await rearCamera.click();
  await expect(rearCamera).toHaveAttribute('aria-pressed', 'true');
  await expect(scene.getByLabel('Element modelu').locator('option', { hasText: 'SZ1-TYL-SK1-WP' })).toHaveCount(1);

  const exportStep = steps.getByRole('button', { name: 'Eksport', exact: true });
  const zip = inspector.getByRole('button', { name: 'Pobierz paczkę ZIP' });
  const manual = inspector.getByRole('button', { name: 'Pobierz instrukcję montażu PDF' });
  await exportStep.click();
  await expect(zip).toBeEnabled();
  await expect(manual).toBeDisabled();
  await expect(
    inspector.getByText(/^SZ1 — Ustal z wykonawcą, jak usztywnić i zamocować szafę bez pleców/),
  ).toBeVisible();

  const mounting = 'Sposób zamocowania i usztywnienia zgodny z uzgodnionym projektem wykonawcy.';
  await doors.click();
  await rear.click();
  await inspector.getByLabel('Usztywnienie i mocowanie szafy').fill(mounting);
  await inspector.getByRole('button', { name: 'Zapisz sposób montażu' }).click();
  await exportStep.click();
  await expect(manual).toBeEnabled();
  const download = page.waitForEvent('download', { timeout: 80_000 });
  await zip.click();
  const entries = unzipSync(await readFile(await (await download).path()));
  const order = strFromU8(entries['02_drzwi_przesuwne/a_zamowienie_na_wymiar.csv'] ?? new Uint8Array());
  expect(order).toContain('SZ1 · przód');
  expect(order).toContain('SZ1 · tył');
  const panels = Object.entries(entries)
    .filter(([name]) => /^01_hurtownia_plyt\/formatki_fronty_.*\.csv$/.test(name))
    .map(([, bytes]) => strFromU8(bytes))
    .join('\n');
  expect(panels).toContain('SZ1-PRZ-SK1-WP');
  expect(panels).toContain('SZ1-TYL-SK1-WP');
  expect(strFromU8(entries['06_montaz/instrukcja_montazu.pdf']?.slice(0, 5) ?? new Uint8Array())).toBe('%PDF-');
  const saved = strFromU8(entries['07_projekt/projekt.json'] ?? new Uint8Array());
  expect(JSON.parse(saved).project.units[0].construction.twoSidedMounting).toBe(mounting);
  expect(JSON.parse(saved).project.units[0].fronts[1].side).toBe('rear');
});
