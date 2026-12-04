import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

test('przenosi zmiany wnętrza i naprawę wymiarów do paczki wykonawcy i udostępnionej kopii', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  const width = page.getByRole('spinbutton', { name: 'Szerokość', exact: true });
  await width.fill('1520');
  await width.press('Enter');
  const ceiling = page.getByLabel('Wysokość sufitu (opcjonalna)');
  await ceiling.fill('2400');
  await ceiling.press('Enter');

  await nav.getByRole('button', { name: 'Wnętrze' }).click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const cells = editor.getByRole('button', { name: /^Komora / });
  await cells.first().click();
  await page.getByRole('button', { name: 'Przegrody pionowe' }).click();
  await expect(cells).toHaveCount(2);
  await cells.first().click();
  await page.getByRole('combobox', { name: 'Drążek', exact: true }).selectOption('drazek-owalny-30x15');
  await expect(editor.locator('.interior-rail')).toHaveCount(1);

  await nav.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await page.getByRole('button', { name: 'Dodaj drzwi przesuwne', exact: true }).click();
  await page.getByRole('button', { name: 'Skrzydło 2', exact: true }).click();
  await page.getByLabel('Materiał wypełnienia').selectOption('egger-h1145-st10-18');
  await nav.getByRole('button', { name: 'Podsumowanie' }).click();
  const warning = page.getByRole('listitem').filter({ hasText: 'Do postawienia zmontowanej szafy' });
  await warning.getByRole('button', { name: 'Napraw' }).click();
  await expect(warning).toHaveCount(0);

  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const files = unzipSync(await readFile(await download.path()));
  function contents(path: string) {
    const bytes = files[path];
    if (!bytes?.length) throw new Error(`W paczce brakuje pliku ${path}`);
    return bytes;
  }
  const doorOrder = strFromU8(contents('02_drzwi_przesuwne/a_zamowienie_na_wymiar.csv'));
  expect(doorOrder).toContain(';1484;2148;2;');
  expect(doorOrder).toContain(';2;Przedni;749;2106;EGGER H1145 ST10');
  const board = strFromU8(contents('01_hurtownia_plyt/formatki_fronty_h1145_st10_18.csv'));
  expect(board).toContain(';SZ1-SK2-WP;Wypełnienie skrzydła;');
  expect(board).toContain(';18;2104;742;1;1;');
  expect(board).toContain('Gniazda wózków Gemini 18 do uzgodnienia z wykonawcą');
  const hardware = strFromU8(contents('04_okucia/lista_okuc.csv'));
  expect(hardware).toContain('rura-drazka-owalna-30x15');
  expect(hardware).toContain('1 × 730');
  expect(JSON.parse(strFromU8(contents('07_projekt/projekt.json'))).project.units[0].dims).toEqual({
    w: 1520,
    h: 2284,
    d: 650,
  });

  await page.getByRole('button', { name: 'Udostępnij' }).click();
  const linkField = page.getByLabel('Link udostępniania');
  await expect(linkField).toHaveValue(/#p=v1\./);
  const recipient = await browser.newContext();
  try {
    const copy = await recipient.newPage();
    await copy.goto(await linkField.inputValue());
    await copy.getByRole('button', { name: 'Otwórz kopię' }).click();
    await expect(copy.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
    await copy.reload();
    await expect(copy.getByLabel('Szerokość', { exact: true })).toHaveValue('1520');
    await expect(copy.getByRole('spinbutton', { name: 'Wysokość', exact: true })).toHaveValue('2284');
    await copy.getByRole('navigation', { name: 'Kroki' }).getByRole('button', { name: 'Drzwi przesuwne' }).click();
    await copy.getByRole('button', { name: 'Skrzydło 2', exact: true }).click();
    await expect(copy.getByLabel('Materiał wypełnienia')).toHaveValue('egger-h1145-st10-18');
  } finally {
    await recipient.close();
  }
  expect(strFromU8(contents('06_montaz/instrukcja_montazu.pdf').subarray(0, 5))).toBe('%PDF-');
});
