import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import r1a from '../../fixtures/projects/R1a-szafa-przesuwna-2s.json' with { type: 'json' };

test('pobiera paczkę z rzutami dwóch różnych szaf i plikami dla wykonawców w widoku 2D', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const first = r1a.project.units[0];
  if (!first) throw new Error('Brak szafy w projekcie wzorcowym R1a.');
  const second = {
    ...first,
    id: 'n100',
    code: 'SZ2',
    dims: { w: 940, h: 1800, d: 450 },
    fronts: [],
    bodies: [
      {
        id: 'n101',
        width: { flex: 1 },
        tiers: [{ id: 'n102', height: { flex: 1 }, interior: { id: 'n103', kind: 'cell' } }],
      },
    ],
  };
  const project = { ...r1a.project, name: 'Garderoba i szafa gospodarcza', units: [first, second], nextId: 104 };
  await page.goto('/');
  await page.getByRole('button', { name: 'Udostępnij' }).click();
  const dialog = page.getByRole('dialog', { name: 'Projekt' });
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'garderoba.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ ...r1a, project })),
  });
  await dialog.getByRole('button', { name: 'Otwórz kopię' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'Eksport', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Tryb widoku' })
    .getByRole('button', { name: 'Przód', exact: true })
    .click();
  await expect(page.locator('canvas')).toHaveCount(0);
  const section = page.getByRole('region', { name: 'Paczka projektu' });
  const button = section.getByRole('button', { name: 'Pobierz paczkę ZIP' });
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  expect(file.suggestedFilename()).toBe('dokumentacja_projektu.zip');
  const files = unzipSync(await readFile(await file.path()));
  const names = Object.keys(files);
  function contents(path: string) {
    const bytes = files[path];
    if (!bytes?.length) throw new Error(`Brak danych pliku ${path}`);
    return bytes;
  }
  const csvFiles = names.filter((path) => /^01_hurtownia_plyt\/formatki_.*\.csv$/.test(path));
  expect(csvFiles.length).toBeGreaterThan(1);
  expect(csvFiles.map((name) => strFromU8(contents(name))).join('\n')).toContain('SZ2-BL');
  for (const pdf of [
    '01_hurtownia_plyt/rozkroj_podglad.pdf',
    '01_hurtownia_plyt/etykiety.pdf',
    '02_drzwi_przesuwne/a_zamowienie_na_wymiar.pdf',
    '05_wiercenie/karty_wiercen.pdf',
    '05_wiercenie/szablony_1do1.pdf',
    '06_montaz/instrukcja_montazu.pdf',
  ]) {
    expect(strFromU8(contents(pdf).subarray(0, 5))).toBe('%PDF-');
  }
  for (const xlsx of [
    '01_hurtownia_plyt/formatki.xlsx',
    '02_drzwi_przesuwne/b_profile_tory_wypelnienia.xlsx',
    '04_okucia/lista_okuc.xlsx',
  ]) {
    expect(unzipSync(contents(xlsx))['xl/workbook.xml']).toBeTruthy();
  }
  const tabs = unzipSync(contents('01_hurtownia_plyt/formatki.xlsx'))['xl/workbook.xml'];
  expect(tabs && strFromU8(tabs)).toContain('name="Korpus');
  expect(tabs && strFromU8(tabs)).toContain('name="Fronty');
  expect(strFromU8(contents('02_drzwi_przesuwne/a_zamowienie_na_wymiar.csv'))).toContain('SZ1');
  expect(strFromU8(contents('03_szklarz/lustra.csv'))).toContain('Szerokość');
  expect(strFromU8(contents('04_okucia/lista_okuc.csv'))).toContain('wkret-konfirmat-7x50');
  const readme = strFromU8(contents('00_PRZECZYTAJ_MNIE.txt'));
  expect(readme).toContain('100%');
  expect(readme).toContain('sevroll-gemini-18');
  expect(readme).toContain('instrukcja_montazu.pdf');
  const manualTask = getDocument({ data: contents('06_montaz/instrukcja_montazu.pdf'), verbosity: 0 });
  try {
    const pdf = await manualTask.promise;
    const cover = await (await pdf.getPage(1)).getTextContent();
    const title = cover.items.map((item) => ('str' in item ? item.str : '')).join(' ');
    for (const word of [project.name, 'SZ1', 'SZ2']) expect(title).toContain(word);
  } finally {
    await manualTask.destroy();
  }
  const saved = JSON.parse(strFromU8(contents('07_projekt/projekt.json')));
  expect(saved.project.units).toEqual(project.units);

  const png = Buffer.from(contents('07_projekt/podglad.png'));
  await testInfo.attach('Podgląd dwóch szaf', { body: png, contentType: 'image/png' });
  // Dekodujemy rzeczywiste PNG. Obie połowy poniżej nagłówków muszą zawierać różne rzuty mebli.
  const regions = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Brak kontekstu 2D.');
    ctx.drawImage(image, 0, 0);
    const half = Math.floor(canvas.width / 2);
    const startY = Math.floor(canvas.height / 3);
    return [0, half].map((x) => {
      const { data } = ctx.getImageData(x, startY, half, canvas.height - startY);
      let drawn = 0;
      for (let i = 0; i < data.length; i += 4) {
        if ((data[i] ?? 255) < 250 && (data[i + 3] ?? 0) > 0) drawn++;
      }
      return drawn;
    });
  }, png.toString('base64'));
  expect(Math.min(...regions)).toBeGreaterThan(10_000);
  expect(regions[0]).not.toBe(regions[1]);

  await page.getByText('Ustawienia hurtowni', { exact: true }).click();
  await page.getByLabel('Krótszy bok').fill('110');
  await page.getByRole('button', { name: 'Zapisz profil' }).click();
  await expect(button).toBeDisabled();
  await expect(section).toContainText('Popraw błędy projektu');
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(button).toBeEnabled();
});
