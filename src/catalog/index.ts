/**
 * Domyślny katalog (minimalny zakres dla szafy przesuwnej R1a/R1b). Dane są w `data/*.json` i przechodzą walidację
 * zod przy ładowaniu; każda pozycja ma źródła i flagę `verified` (ADR 0005).
 */
import { createCatalog, parseCatalogData } from '@/core/catalog/catalog';
import type { Catalog, SlidingDoorSystem } from '@/core/catalog/types';
import { formatIssues } from '@/core/model/validate';
import accessories from './data/accessories.json';
import boards from './data/boards.json';
import connectors from './data/connectors.json';
import cuttingServices from './data/cuttingServices.json';
import drawerSystems from './data/drawerSystems.json';
import edgeBands from './data/edgeBands.json';
import { furnitureHardware } from './data/furnitureHardware';
import glass from './data/glass.json';
import hardware from './data/hardware.json';
import rails from './data/rails.json';
import shelfPins from './data/shelfPins.json';
import slidingSystems from './data/slidingSystems.json';
import wallFixings from './data/wallFixings.json';
import { deriveBlumAntaro } from './drawers/blumAntaro';
import { blumDrawerHardware, blumDrawerSystems } from './drawers/blumAntaroData';
import { grassDynaproHardware, grassDynaproSystem } from './drawers/grassDynapro';
import { deriveGtvH45Prestige } from './drawers/gtvH45';
import { hettichQuadroHardware, hettichQuadroSystem } from './drawers/hettichQuadro';
import { deriveUndermountDrawer } from './drawers/undermount';
import { hingeHardware, hingeSystems } from './hinges';
import { deriveLagunaRamaGama } from './sliding/lagunaRamaGama';
import { deriveSevrollGemini18 } from './sliding/sevrollGemini18';

/** Wersja katalogu; zmiana wartości lub pozycji podnosi wersję (projekt zapisuje ją jako `catalogVersion`). */
export const CATALOG_VERSION = '2026.12.21';

/** Preset profilu hurtowni dla nowych projektów. */
export const DEFAULT_CUTTING_SERVICE_ID = 'hurtownia-ogolna';

const slidingRegistry = new Map<string, SlidingDoorSystem['derive']>([
  ['sevroll-gemini-18', deriveSevrollGemini18],
  ['sevroll-gemini-18-oaza', deriveSevrollGemini18],
  ['sevroll-gemini-18-focus-ii', deriveSevrollGemini18],
  ['laguna-rama-gama', deriveLagunaRamaGama],
]);

/** Surowe dane katalogu (przed walidacją). */
export const CATALOG_DATA: unknown = {
  version: CATALOG_VERSION,
  boards,
  glass,
  edgeBands,
  hardware: [
    ...hardware,
    ...blumDrawerHardware,
    ...accessories,
    ...hingeHardware,
    ...furnitureHardware,
    ...hettichQuadroHardware,
    ...grassDynaproHardware,
  ],
  hingeSystems,
  connectors,
  shelfPins,
  rails,
  drawerSystems: [...drawerSystems, ...blumDrawerSystems, hettichQuadroSystem, grassDynaproSystem],
  slidingSystems,
  wallFixings,
  cuttingServices,
};

/** Waliduje dane i buduje katalog; błąd danych to błąd programisty (wykrywają go testy). */
export function loadCatalog(raw: unknown = CATALOG_DATA): Catalog {
  const parsed = parseCatalogData(raw);
  if (!parsed.ok) throw new Error(`Katalog jest niepoprawny:\n${formatIssues(parsed.issues).join('\n')}`);
  return createCatalog(
    parsed.value,
    slidingRegistry,
    new Map([
      ['gtv-h45-prestige', deriveGtvH45Prestige],
      ...blumDrawerSystems.map((s) => [s.id, deriveBlumAntaro] as const),
      [hettichQuadroSystem.id, deriveUndermountDrawer],
      [grassDynaproSystem.id, deriveUndermountDrawer],
    ]),
  );
}

export const defaultCatalog: Catalog = loadCatalog();
