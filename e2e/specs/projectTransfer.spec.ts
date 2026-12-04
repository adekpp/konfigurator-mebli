import { expect, test } from '@playwright/test';

test('otwiera link w nowej przeglądarce, a otwartą kopię można cofnąć i zachować w autozapisie', async ({
  page,
  browser,
}) => {
  // Osobny kontekst odbiorcy i ponowne uruchomienie aplikacji po autozapisie.
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('r1b');
  await page.getByRole('button', { name: 'Udostępnij' }).click();
  const linkField = page.getByRole('dialog', { name: 'Projekt' }).getByLabel('Link udostępniania');
  await expect(linkField).toHaveValue(/^http.*#p=v1\.[A-Za-z0-9_-]+$/);
  const link = await linkField.inputValue();

  const fresh = await browser.newContext();
  try {
    const recipient = await fresh.newPage();
    await recipient.goto(link);
    const dialog = recipient.getByRole('dialog', { name: 'Projekt' });
    await expect(dialog.getByText('R1b — szafa przesuwna, 3 skrzydła')).toBeVisible();
    await dialog.getByRole('button', { name: 'Otwórz kopię' }).click();
    const width = recipient.getByLabel('Szerokość', { exact: true });
    await expect(width).toHaveValue('2400');
    await expect(recipient).not.toHaveURL(/#p=/);
    await recipient.getByRole('button', { name: 'Cofnij', exact: true }).click();
    await expect(width).toHaveValue('1600');
    await recipient.getByRole('button', { name: 'Ponów', exact: true }).click();
    await expect(recipient.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
    await recipient.reload();
    await expect(width).toHaveValue('2400');
  } finally {
    await fresh.close();
  }
});

test('pobiera JSON i pozostawia otwarty projekt do chwili potwierdzenia importu', async ({ page }) => {
  await page.goto('/');
  const width = page.getByLabel('Szerokość', { exact: true });
  await width.fill('1700');
  await width.press('Enter');
  const share = page.getByRole('button', { name: 'Udostępnij' });
  await share.click();
  const dialog = page.getByRole('dialog', { name: 'Projekt' });
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Zapisz plik JSON' }).click(),
  ]);
  expect(file.suggestedFilename()).toBe('projekt.json');
  const path = await file.path();
  await dialog.getByRole('button', { name: 'Zamknij' }).click();
  await page.getByLabel('Wzorzec szafy').selectOption('r1b');

  async function pickSavedFile() {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      dialog.getByRole('button', { name: 'Wczytaj plik JSON' }).click(),
    ]);
    await chooser.setFiles(path);
    await expect(dialog.getByRole('button', { name: 'Otwórz kopię' })).toBeVisible();
  }

  await share.click();
  await pickSavedFile();
  await dialog.getByRole('button', { name: 'Zamknij' }).click();
  await expect(width).toHaveValue('2400');

  await page.evaluate(() => {
    location.hash = '#p=v1.%';
  });
  await expect(dialog.getByRole('alert')).toContainText('Link projektu jest niepoprawny.');
  await dialog.getByRole('button', { name: 'Wróć' }).click();
  await pickSavedFile();
  await dialog.getByRole('button', { name: 'Otwórz kopię' }).click();
  await expect(width).toHaveValue('1700');
});
