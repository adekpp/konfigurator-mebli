/**
 * Tworzenie nowego projektu. Wartości katalogowe (profil hurtowni, wersja katalogu) i identyfikator projektu
 * podaje wywołujący: rdzeń nie zna konkretnych producentów i nie generuje losowych ID.
 */
import type { CuttingServiceProfile } from './cuttingService';
import { type Project, SCHEMA_VERSION, type UnitType } from './schema';

export interface NewProjectInput {
  readonly id: string;
  readonly name: string;
  readonly catalogVersion: string;
  readonly cuttingService: CuttingServiceProfile;
}

export function createProject(input: NewProjectInput): Project {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: input.id,
    name: input.name,
    catalogVersion: input.catalogVersion,
    cuttingService: input.cuttingService,
    units: [],
    nextId: 1,
  };
}

/** Prefiks kodu mebla w etykietach formatek (`SZ1-BL`, `RG1-PR2`). */
export const UNIT_CODE_PREFIX: Readonly<Record<UnitType, string>> = {
  wardrobe: 'SZ',
  builtIn: 'SZ',
  shelving: 'RG',
  chest: 'KM',
  tvUnit: 'RTV',
};

/** Kolejny kod dla typu: najwyższy istniejący numer z tym prefiksem + 1 (kody nie są ponownie używane). */
export function nextUnitCode(project: Project, type: UnitType): string {
  const prefix = UNIT_CODE_PREFIX[type];
  let max = 0;
  for (const unit of project.units) {
    const m = /^([A-Z]+)(\d+)$/.exec(unit.code);
    if (m?.[1] === prefix) max = Math.max(max, Number(m[2]));
  }
  return `${prefix}${max + 1}`;
}
