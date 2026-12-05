import { expect, test } from '@playwright/test';

test('zmienia profil, sprawdza wymiary i zapisuje wybór płyty osobno dla każdego skrzydła', async ({ page }) => {
  await page.goto('/');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const openDoors = () => steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await openDoors();

  const profile = page.getByRole('combobox', { name: 'System i profil uchwytu' });
  await expect(profile).toHaveValue('sevroll-gemini-18');
  await expect(page.getByText(/789 × 2122/)).toBeVisible();
  await expect(page.getByText(/19,4 kg/)).toBeVisible();
  await profile.selectOption('sevroll-gemini-18-oaza');
  await expect(page.getByText(/796 × 2122/)).toBeVisible();
  await expect(page.getByText(/2120 × 789/)).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Liczba skrzydeł' }).locator('option[value="6"]')).toHaveCount(0);

  await page.getByText('Długości torów', { exact: true }).click();
  await expect(page.getByText('Tor górny', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Podziel wypełnienie' })).toBeDisabled();

  const leaf = (index: number) => page.getByRole('button', { name: `Skrzydło ${index}`, exact: true });
  const material = page.getByRole('combobox', { name: 'Materiał wypełnienia' });
  await leaf(2).click();
  await material.selectOption('plyta-wiorowa-18-biala');
  await leaf(1).click();
  await expect(material).toHaveValue('');
  await leaf(2).click();
  await expect(material).toHaveValue('plyta-wiorowa-18-biala');

  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(material).toHaveValue('');
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  await expect(material).toHaveValue('plyta-wiorowa-18-biala');
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();

  await page.reload();
  await openDoors();
  await expect(profile).toHaveValue('sevroll-gemini-18-oaza');
  await leaf(2).click();
  await expect(material).toHaveValue('plyta-wiorowa-18-biala');
});

test('wybiera Focus II C i pokazuje jego formatkę oraz części do zakupu', async ({ page }) => {
  await page.goto('/');
  const steps = page.getByRole('navigation', { name: 'Kroki' });
  const doors = steps.getByRole('button', { name: 'Drzwi przesuwne', exact: true });
  await doors.click();
  const profile = page.getByRole('combobox', { name: 'System i profil uchwytu' });
  const softClose = page.getByRole('checkbox', { name: /^Domykacze/ });
  await softClose.check();
  await profile.selectOption('sevroll-gemini-18-focus-ii');
  await expect(softClose).not.toBeChecked();
  await expect(softClose).toBeDisabled();
  await expect(page.getByText(/795 × 2122/)).toBeVisible();
  await expect(page.getByText(/2120 × 788/)).toBeVisible();
  await expect(page.getByText('Zapisano na tym urządzeniu', { exact: true })).toBeVisible();

  await page.reload();
  await doors.click();
  await expect(profile).toHaveValue('sevroll-gemini-18-focus-ii');
  await steps.getByRole('button', { name: 'Okucia', exact: true }).click();
  const fittings = page.getByRole('region', { name: 'Lista okuć' });
  for (const [product, code] of [
    [/WD18C HI-TEC/, '10198'],
    [/górny Focus/i, '10196'],
  ] as const) {
    await expect(fittings.getByRole('listitem').filter({ hasText: product })).toContainText('2 kpl');
    await fittings.getByRole('button', { name: product }).click();
    const dialog = page.getByRole('dialog', { name: product });
    await expect(dialog).toContainText(code);
    await expect(dialog).toContainText('Komplet zawiera dwa');
    await expect(dialog.locator('canvas')).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await expect(fittings).not.toContainText('zestaw okuć jednego skrzydła');
});
