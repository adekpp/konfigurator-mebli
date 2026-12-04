import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { encodeProjectFile } from '@/core/model/file';
import { r1aLikeProject } from '@/core/testing/fixtures';
import {
  createProjectShareUrl,
  forkProject,
  MAX_LINK_PROJECT_BYTES,
  MAX_PROJECT_FILE_BYTES,
  MAX_SHARE_FRAGMENT_CHARS,
  projectJsonFile,
  readProjectJsonFile,
  readProjectShareFragment,
} from '@/persistence/projectTransfer';

const project = { ...r1aLikeProject(), name: 'Zażółć gęślą jaźń 🪚' };

describe('plik projektu JSON', () => {
  it('zapisuje deterministyczną kopertę UTF-8 i odczytuje ten sam projekt', async () => {
    const file = projectJsonFile(project);
    const text = await file.text();
    expect(await projectJsonFile(project).text()).toBe(text);
    expect(JSON.parse(text)).toMatchObject({
      format: 'konfigurator-mebli/projekt',
      schemaVersion: project.schemaVersion,
      catalogVersion: project.catalogVersion,
      appVersion: expect.any(String),
      project,
    });
    await expect(readProjectJsonFile(new Blob(['\ufeff', text]))).resolves.toEqual({
      ok: true,
      project,
      migratedFrom: null,
    });
  });

  it('odrzuca pliki spoza formatu, niesprawny UTF-8 i przekroczony limit', async () => {
    await expect(readProjectJsonFile(new Blob(['{"projekt":']))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'notJson' },
    });
    await expect(readProjectJsonFile(new Blob(['{}']))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'notProjectFile' },
    });
    await expect(readProjectJsonFile(new Blob([new Uint8Array([0xff])]))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'fileRead' },
    });
    await expect(readProjectJsonFile(new Blob([new Uint8Array(MAX_PROJECT_FILE_BYTES + 1)]))).resolves.toMatchObject({
      ok: false,
      error: { kind: 'fileTooLarge' },
    });
  });
});

describe('link projektu', () => {
  it('koduje deterministyczny fragment deflate-raw i base64url bez parametrów dotychczasowego adresu', async () => {
    const address = 'https://konfigurator.example/podglad/?tryb=lokalny#test';
    const created = await createProjectShareUrl(project, address);
    if (!created.ok) throw new Error('Eksport linku nie powiódł się');
    const url = new URL(created.url);
    expect(url.pathname).toBe('/podglad/');
    expect(url.search).toBe('');
    expect(url.hash).toMatch(/^#p=v1\.[A-Za-z0-9_-]+$/);
    await expect(createProjectShareUrl(project, address)).resolves.toEqual(created);
    await expect(readProjectShareFragment(url.hash)).resolves.toEqual({ ok: true, project, migratedFrom: null });
  });

  it('rozpoznaje zwykłe kotwice, nieobsługiwaną wersję i niepoprawne dane', async () => {
    await expect(readProjectShareFragment('#materialy')).resolves.toBeUndefined();
    await expect(readProjectShareFragment('#p=v3.ABCD')).resolves.toMatchObject({ error: { kind: 'linkVersion' } });
    await expect(readProjectShareFragment('#p=v1.AB%CD')).resolves.toMatchObject({ error: { kind: 'linkInvalid' } });
    await expect(readProjectShareFragment('#p=v1.ABCD')).resolves.toMatchObject({ error: { kind: 'linkInvalid' } });
    const file = { ...encodeProjectFile(project, 'test'), schemaVersion: project.schemaVersion + 1 };
    const fragment = `#p=v1.${deflateRawSync(JSON.stringify(file)).toString('base64url')}`;
    await expect(readProjectShareFragment(fragment)).resolves.toMatchObject({ error: { kind: 'newerVersion' } });
  });

  it('ogranicza zarówno długość fragmentu, jak i rozmiar danych po rozpakowaniu', async () => {
    const long = `#p=v1.${'A'.repeat(MAX_SHARE_FRAGMENT_CHARS)}`;
    await expect(readProjectShareFragment(long)).resolves.toMatchObject({ error: { kind: 'linkTooLarge' } });
    const compressed = deflateRawSync(' '.repeat(MAX_LINK_PROJECT_BYTES + 1)).toString('base64url');
    const expanded = `#p=v1.${compressed}`;
    expect(expanded.length).toBeLessThan(MAX_SHARE_FRAGMENT_CHARS);
    await expect(readProjectShareFragment(expanded)).resolves.toMatchObject({ error: { kind: 'linkTooLarge' } });
  });
});

it('kopiuje projekt pod nowym ID bez zmiany jego zawartości i powiązań', () => {
  const first = forkProject(project);
  const second = forkProject(project);
  expect(new Set([project.id, first.id, second.id]).size).toBe(3);
  expect({ ...first, id: project.id }).toEqual(project);
});
