/**
 * Domyślny katalog (minimalny zakres dla szafy przesuwnej R1a/R1b). Dane są w `data/*.json` i przechodzą walidację
 * zod przy ładowaniu; każda pozycja ma źródła i flagę `verified` (ADR 0005).
 */
import { createCatalog, parseCatalogData } from '@/core/catalog/catalog';
import type { Catalog } from '@/core/catalog/types';
import { formatIssues } from '@/core/model/validate';
import boards from './data/boards.json';
import connectors from './data/connectors.json';
import cuttingServices from './data/cuttingServices.json';
import edgeBands from './data/edgeBands.json';
import hardware from './data/hardware.json';
import rails from './data/rails.json';
import shelfPins from './data/shelfPins.json';
import slidingSystems from './data/slidingSystems.json';
import wallFixings from './data/wallFixings.json';

/** Wersja katalogu; zmiana wartości lub pozycji podnosi wersję (projekt zapisuje ją jako `catalogVersion`). */
export const CATALOG_VERSION = '2026.12.1';

/** Preset profilu hurtowni dla nowych projektów. */
export const DEFAULT_CUTTING_SERVICE_ID = 'hurtownia-ogolna';

/** Surowe dane katalogu (przed walidacją). */
export const CATALOG_DATA: unknown = {
  version: CATALOG_VERSION,
  boards,
  edgeBands,
  hardware,
  connectors,
  shelfPins,
  rails,
  slidingSystems,
  wallFixings,
  cuttingServices,
};

/** Waliduje dane i buduje katalog; błąd danych to błąd programisty (wykrywają go testy). */
export function loadCatalog(raw: unknown = CATALOG_DATA): Catalog {
  const parsed = parseCatalogData(raw);
  if (!parsed.ok) throw new Error(`Katalog jest niepoprawny:\n${formatIssues(parsed.issues).join('\n')}`);
  return createCatalog(parsed.value);
}

export const defaultCatalog: Catalog = loadCatalog();
