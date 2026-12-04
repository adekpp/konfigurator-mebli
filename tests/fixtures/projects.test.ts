/**
 * Pliki wzorców `fixtures/projects/*.json` (ręczne wyliczenia: `docs/fixtures/`).
 * Muszą przechodzić bieżący schemat i wskazywać istniejące pozycje katalogu właściwego rodzaju.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CATALOG_VERSION, defaultCatalog } from '@/catalog';
import { decodeProjectJson } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import { iterateUnitNodes } from '@/core/model/traverse';
import { decodeErrorMessage } from '@/i18n/pl';

const DIR = fileURLToPath(new URL('../../fixtures/projects/', import.meta.url));
const FILES = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort();

function load(file: string): { project: Project; migratedFrom: number | null; envelopeVersion: unknown } {
  const text = readFileSync(join(DIR, file), 'utf8');
  const result = decodeProjectJson(text);
  if (!result.ok) {
    const { title, details } = decodeErrorMessage(result.error);
    throw new Error(`${file}: ${title}\n${details.join('\n')}`);
  }
  const envelope: { catalogVersion?: unknown } = JSON.parse(text);
  return { project: result.project, migratedFrom: result.migratedFrom, envelopeVersion: envelope.catalogVersion };
}

/** Odwołania projektu do katalogu: [opis, id, czy pozycja istnieje we właściwej sekcji]. */
function catalogRefs(project: Project): [string, string, boolean][] {
  const refs: [string, string, boolean][] = [];
  for (const unit of project.units) {
    const { materials, construction } = unit;
    refs.push([
      `${unit.code}: płyta korpusu`,
      materials.carcass,
      defaultCatalog.board(materials.carcass) !== undefined,
    ]);
    refs.push([`${unit.code}: plecy`, materials.back, defaultCatalog.board(materials.back) !== undefined]);
    refs.push([`${unit.code}: obrzeże`, materials.edgeThin, defaultCatalog.edgeBand(materials.edgeThin) !== undefined]);
    if (materials.fronts !== undefined) {
      refs.push([
        `${unit.code}: płyta frontów`,
        materials.fronts,
        defaultCatalog.board(materials.fronts) !== undefined,
      ]);
    }
    if (construction.connector) {
      const id = construction.connector.systemId;
      refs.push([`${unit.code}: złącze`, id, defaultCatalog.connector(id) !== undefined]);
    }
    for (const node of iterateUnitNodes(unit)) {
      if (node.kind === 'cell' && node.insert?.kind === 'rail') {
        const id = node.insert.systemId;
        refs.push([`${unit.code}: drążek ${node.insert.id}`, id, defaultCatalog.rail(id) !== undefined]);
      }
    }
    for (const front of unit.fronts) {
      if (front.kind === 'sliding') {
        refs.push([
          `${unit.code}: drzwi ${front.id}`,
          front.systemId,
          defaultCatalog.slidingSystem(front.systemId) !== undefined,
        ]);
      } else {
        refs.push([
          `${unit.code}: zawiasy ${front.id}`,
          front.hingeSystemId,
          defaultCatalog.hingeSystem(front.hingeSystemId) !== undefined,
        ]);
        if (front.handleId)
          refs.push([
            `${unit.code}: uchwyt ${front.id}`,
            front.handleId,
            defaultCatalog.item(front.handleId)?.kind === 'frontPull',
          ]);
      }
    }
  }
  return refs;
}

describe('pliki wzorców w fixtures/projects', () => {
  it('zawiera wzorce R1, R2, nadstawek, drzwi ramowych i montażu pionowego', () => {
    expect(FILES).toEqual([
      'M5-korpusy-2x2.json',
      'M5-laguna-rama-gama.json',
      'M5-montaz-pionowy.json',
      'R1a-szafa-przesuwna-2s.json',
      'R1b-szafa-przesuwna-3s.json',
      'R2-bryly-z-szufladami.json',
      'R3-szafa-uchylna.json',
      'R4-zabudowa-wnekowa.json',
      'R5-regal.json',
      'R6-komoda.json',
      'R7-rtv.json',
    ]);
  });

  describe.each(FILES)('%s', (file) => {
    it('przechodzi bieżący schemat bez migracji', () => {
      expect(load(file).migratedFrom).toBeNull();
    });

    it('wskazuje bieżącą wersję katalogu', () => {
      const { project, envelopeVersion } = load(file);
      expect(project.catalogVersion).toBe(CATALOG_VERSION);
      expect(envelopeVersion).toBe(CATALOG_VERSION);
    });

    it('odwołuje się do istniejących pozycji katalogu właściwego rodzaju', () => {
      const missing = catalogRefs(load(file).project).filter(([, , ok]) => !ok);
      expect(missing).toEqual([]);
    });

    it('profil hurtowni jest kopią presetu z katalogu', () => {
      const { project } = load(file);
      const presetId = project.cuttingService.presetId;
      expect(presetId).toBeDefined();
      expect(project.cuttingService).toEqual(defaultCatalog.cuttingService(presetId ?? '')?.profile);
    });
  });
});
