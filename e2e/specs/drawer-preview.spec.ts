import { expect, type Locator, test } from '@playwright/test';

async function clickModel(canvas: Locator, horizontalOffset: number, verticalRatio: number) {
  const bounds = await canvas.boundingBox();
  if (!bounds) throw Error('Brak podglądu modelu.');
  // Perspektywę wyznacza pionowy kąt kamery, więc odsunięcie od środka liczymy z wysokości.
  await canvas.click({
    position: { x: bounds.width / 2 + bounds.height * horizontalOffset, y: bounds.height * verticalRatio },
  });
}

test('wysuwa front komody po kliknięciu i zamyka po kliknięciu w przesunięty front', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('combobox', { name: /^Wzorzec / }).selectOption('r6');
  const scene = page.getByRole('region', { name: 'Podgląd 3D' });
  const canvas = scene.locator('canvas');
  const selection = scene.getByLabel('Element modelu').locator('option:checked');
  const move = scene.getByRole('button', { name: 'Wysunięcie szuflady' });
  await expect.poll(async () => (await canvas.boundingBox())?.width ?? 0).toBeGreaterThan(700);

  // Punkt po lewej znajduje się poza zamkniętym korpusem, w obszarze wysuniętego frontu.
  await clickModel(canvas, -0.365, 0.325);
  await expect(selection).toHaveText('Wybierz element');
  await clickModel(canvas, -0.1, 0.274);
  await expect(selection).toHaveText('KM1-SF4-FZ');
  await expect(move).toHaveAttribute('aria-pressed', 'true');
  await clickModel(canvas, -0.365, 0.325);
  await expect(selection).toHaveText('KM1-SF4-FZ');
  await expect(move).toHaveAttribute('aria-pressed', 'false');
});

test('po odsłonięciu wnętrza wysuwa skrzynkę i składa ją przed przywróceniem drzwi', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('combobox', { name: /^Wzorzec / }).selectOption('r2');
  const scene = page.getByRole('region', { name: 'Podgląd 3D' });
  const canvas = scene.locator('canvas');
  const selection = scene.getByLabel('Element modelu').locator('option:checked');
  const move = scene.getByRole('button', { name: 'Wysunięcie szuflady' });
  await expect.poll(async () => (await canvas.boundingBox())?.width ?? 0).toBeGreaterThan(700);
  await scene.getByRole('button', { name: 'Ukryj drzwi' }).click();
  await clickModel(canvas, -0.17, 0.655);
  await expect(selection).toHaveText('SZ1-B1-SF2-CZ');
  await expect(move).toHaveAttribute('aria-pressed', 'true');
  await scene.getByRole('button', { name: 'Pokaż drzwi' }).click();
  await expect(move).toHaveAttribute('aria-pressed', 'false');
  await move.press('Enter');
  await expect(scene.getByRole('button', { name: 'Pokaż drzwi' })).toBeVisible();
  await expect(move).toHaveAttribute('aria-pressed', 'true');
});
