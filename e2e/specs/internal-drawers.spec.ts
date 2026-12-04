import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

async function pdfText(data: Uint8Array) {
  const task = getDocument({ data, verbosity: 0, useSystemFonts: false });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
      page.cleanup();
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}

test('zmienia konstrukcję szuflady na Blum K, zachowuje wybór i eksportuje faktyczne okucia i obróbki', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  const width = page.getByLabel('Szerokość', { exact: true });
  await width.fill('1050');
  await width.press('Enter');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await page.getByRole('button', { name: 'Dodaj drzwi przesuwne', exact: true }).click();
  const interior = nav.getByRole('button', { name: 'Wnętrze' });
  await interior.click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const cell = editor.getByRole('button', { name: /^Komora / }).first();
  await cell.click();
  await inspector.getByRole('button', { name: 'Przegrody pionowe' }).click();
  await cell.click();
  await inspector.getByRole('button', { name: 'Dodaj szuflady wewnętrzne' }).click();
  const system = inspector.getByRole('combobox', { name: 'System szuflad' });
  await system.selectOption('blum-tandembox-antaro-k');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(system).toHaveValue('gtv-h45-prestige');
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  await inspector.getByLabel('Długość prowadnic').selectOption('500');
  await expect(inspector.getByText('500 mm · 578.5001M')).toBeVisible();
  await expect(editor.getByLabel('Czoło szuflady SZ1-SF1-CZ')).toHaveCount(1);
  await expect(page.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
  await page.reload();
  await interior.click();
  await cell.click();
  await expect(system).toHaveValue('blum-tandembox-antaro-k');
  await page.getByRole('navigation', { name: 'Tryb widoku' }).getByRole('button', { name: '3D', exact: true }).click();
  const view = page.getByRole('region', { name: 'Podgląd 3D' });
  await expect(view.locator('canvas')).toBeVisible();
  await view.getByRole('combobox', { name: 'Element modelu' }).selectOption({ label: 'SZ1-SF1-BL' });
  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const zip = unzipSync(await readFile(await file.path()));
  const read = (name: string) => {
    const data = zip[name];
    if (!data) throw new Error(`Brak ${name}`);
    return data;
  };
  const order = strFromU8(read('04_okucia/lista_okuc.csv'));
  for (const sku of ['378K5002SA', '578.5001M', 'Z30K000S', 'ZIF.71K0', 'Z31L1036A', 'ZIF.80M5'])
    expect(order).toContain(sku);
  const cuts = Object.entries(zip)
    .filter(([k]) => k.startsWith('01_hurtownia_plyt/') && k.endsWith('.csv'))
    .map(([, v]) => strFromU8(v))
    .join('\n');
  expect(cuts).toContain('SZ1-SF1-DN');
  expect(cuts).toContain('SZ1-SF1-TY');
  expect(cuts).not.toContain('SZ1-SF1-BL');
  expect(cuts).not.toContain('SZ1-SF1-CZ');
  expect(await pdfText(read('05_wiercenie/karty_wiercen.pdf'))).toContain(
    'Punkt mocowania uchwytu drewnianego tyłu Blum',
  );
  const manual = await pdfText(read('06_montaz/instrukcja_montazu.pdf'));
  expect(manual).toContain('Złóż TANDEMBOX K');
  expect(manual).toContain('37, 261, 293');
  expect(strFromU8(read('07_projekt/projekt.json'))).toContain('blum-tandembox-antaro-k');
});

test('dobiera szuflady za drzwiami, cofa edycję i uwzględnia zapisane komory w paczce produkcyjnej', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.getByLabel('Wzorzec szafy').selectOption('empty');
  const width = page.getByLabel('Szerokość', { exact: true });
  await width.fill('1050');
  await width.press('Enter');
  const nav = page.getByRole('navigation', { name: 'Kroki' });
  await nav.getByRole('button', { name: 'Drzwi przesuwne', exact: true }).click();
  await page.getByRole('button', { name: 'Dodaj drzwi przesuwne', exact: true }).click();

  const interior = nav.getByRole('button', { name: 'Wnętrze' });
  await interior.click();
  const editor = page.getByRole('region', { name: 'Edytor wnętrza' });
  const inspector = page.getByRole('complementary', { name: 'Inspektor' });
  const cells = editor.getByRole('button', { name: /^Komora / });
  const add = inspector.getByRole('button', { name: 'Dodaj szuflady wewnętrzne' });
  const fronts = editor.getByLabel(/^Czoło szuflady/);
  const undo = page.getByRole('button', { name: 'Cofnij', exact: true });
  await cells.first().click();
  await add.click();
  await expect(inspector.getByRole('alert')).toContainText('Skrzydła zasłaniają przejście szuflady');
  await expect(fronts).toHaveCount(0);
  await undo.click();
  await inspector.getByRole('button', { name: 'Przegrody pionowe' }).click();
  await expect(cells).toHaveCount(2);
  await cells.first().click();
  await add.click();
  await expect(fronts).toHaveCount(1);
  const drawer = inspector.getByRole('group', { name: 'Szuflady wewnętrzne' });
  const automaticSpacers = drawer.getByLabel('Dobierz dystanse do otwarcia drzwi');
  await automaticSpacers.uncheck();
  const manualSpacer = drawer.getByLabel('Dystans z każdej strony');
  await expect(manualSpacer).toHaveValue('0');
  await manualSpacer.fill('1');
  await manualSpacer.press('Enter');
  await expect(drawer.getByRole('alert')).toContainText('Dystans składa się z warstw płyty korpusu po 18 mm');
  await automaticSpacers.check();
  await expect(drawer).toContainText('0 mm / 0 mm');
  await drawer.getByLabel('Długość prowadnic').selectOption('500');
  await expect(drawer).toContainText('PK-0-H45-500');
  await drawer.getByRole('button', { name: 'Dodaj kolejną szufladę' }).click();
  await expect(fronts).toHaveCount(2);
  await undo.click();
  await expect(fronts).toHaveCount(1);
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  const secondHeight = drawer.getByLabel('Wysokość miejsca na szufladę 2');
  await secondHeight.fill('20');
  await secondHeight.press('Enter');
  await expect(drawer.getByRole('alert')).toContainText('Szuflada 2. Szuflady nie mieszczą się na wysokość.');
  await secondHeight.fill('230');
  await secondHeight.press('Enter');
  await expect(page.getByRole('banner').getByRole('status')).toContainText('Zapisano na tym urządzeniu');
  await page.reload();
  await interior.click();
  await cells.first().click();
  await expect(secondHeight).toHaveValue('230');
  await expect(drawer.getByLabel('Długość prowadnic')).toHaveValue('500');
  await expect(fronts).toHaveCount(2);

  const modes = page.getByRole('navigation', { name: 'Tryb widoku' });
  await modes.getByRole('button', { name: '3D', exact: true }).click();
  const preview = page.getByRole('region', { name: 'Podgląd 3D' });
  await expect(preview.locator('canvas')).toBeVisible();
  const parts = preview.getByRole('combobox', { name: 'Element modelu' });
  await parts.selectOption({ label: 'SZ1-SF2-CZ' });
  await expect(parts.locator('option:checked')).toHaveText('SZ1-SF2-CZ');

  await nav.getByRole('button', { name: 'Eksport', exact: true }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: 'Pobierz paczkę ZIP' }).click(),
  ]);
  const files = unzipSync(await readFile(await file.path()));
  function contents(path: string) {
    const bytes = files[path];
    if (!bytes?.length) throw new Error(`Brak pliku ${path}`);
    return bytes;
  }
  const order = strFromU8(contents('04_okucia/lista_okuc.csv'));
  expect(order.split('\r\n').find((row) => row.includes('PK-0-H45-500'))).toContain(';2;2;kpl;');
  const cutList = Object.entries(files)
    .filter(([name]) => name.startsWith('01_hurtownia_plyt/') && name.endsWith('.csv'))
    .map(([, bytes]) => strFromU8(bytes))
    .join('\n');
  for (const suffix of ['BL', 'BP', 'CZ', 'TY', 'DN']) expect(cutList).toContain(`SZ1-SF2-${suffix}`);
  const saved = JSON.parse(strFromU8(contents('07_projekt/projekt.json'))).project;
  expect(saved.units[0].bodies[0].tiers[0].interior.children[0].insert).toMatchObject({
    kind: 'drawers',
    nl: 500,
    spacer: 'auto',
    items: [{ height: { mm: 200 } }, { height: { mm: 230 } }],
  });
  expect(await pdfText(contents('05_wiercenie/karty_wiercen.pdf'))).toContain('SZ1-SF2-BL');
  const manual = await pdfText(contents('06_montaz/instrukcja_montazu.pdf'));
  expect(manual).toContain('Skręć skrzynkę SZ1-SF2-CZ');
  expect(manual).toContain('Zamontuj prowadnice 500 mm do SZ1-SF2-CZ');
});
