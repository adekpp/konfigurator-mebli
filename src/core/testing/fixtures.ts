/**
 * Dane testowe rdzenia (bez fast-check — arbitraria są w plikach `*.property.test.ts`).
 * ID katalogowe z prefiksem `test-` nie istnieją w katalogu; schemat projektu ich nie sprawdza.
 */
import type { CuttingServiceProfile } from '@/core/model/cuttingService';
import { createProject } from '@/core/model/factory';
import { type Materials, type Project, SCHEMA_VERSION } from '@/core/model/schema';

export const TEST_CUTTING_SERVICE: CuttingServiceProfile = {
  name: 'Profil testowy',
  sheet: { l: 2800, w: 2070 },
  kerf: 4.4,
  trim: 10,
  minPart: { long: 240, short: 100 },
  precision: 1,
  tolerance: 1,
  bandAllowance: 30,
  services: { cups: false, groove: false },
};

export const TEST_MATERIALS: Materials = {
  carcass: 'test-plyta-18',
  back: 'test-hdf-3',
  edgeThin: 'test-abs-22x08',
};

export function emptyProject(): Project {
  return createProject({
    id: 'p-test',
    name: 'Projekt testowy',
    catalogVersion: 'test',
    cuttingService: TEST_CUTTING_SERVICE,
  });
}

/**
 * Szafa jak wzorzec R1a: 1600 × 2300 × 650, cokół 100, plecy przybite, drzwi przesuwne w korpusie;
 * dwie kolumny rozdzielone przegrodą przypiętą do zakładki: lewa — drążek pod półką stałą, prawa — 5 półek.
 */
export function r1aLikeProject(): Project {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: 'p-r1a',
    name: 'Szafa przesuwna R1a',
    catalogVersion: 'test',
    cuttingService: TEST_CUTTING_SERVICE,
    room: { ceilingH: 2500 },
    units: [
      {
        id: 'n1',
        code: 'SZ1',
        type: 'wardrobe',
        dims: { w: 1600, h: 2300, d: 650 },
        construction: { base: { kind: 'plinth', h: 100, setback: 0 }, back: { kind: 'nailed' } },
        materials: TEST_MATERIALS,
        bodies: [
          {
            id: 'n2',
            width: { flex: 1 },
            tiers: [
              {
                id: 'n3',
                height: { flex: 1 },
                interior: {
                  kind: 'split',
                  id: 'n4',
                  axis: 'x',
                  children: [
                    {
                      kind: 'split',
                      id: 'n5',
                      axis: 'y',
                      children: [
                        { kind: 'cell', id: 'n6', insert: { kind: 'rail', id: 'n7', systemId: 'test-drazek-owalny' } },
                        { kind: 'cell', id: 'n8' },
                      ],
                      sizes: [{ flex: 1 }, { mm: 360 }],
                      dividers: [{ id: 'n9', kind: 'fixedShelf' }],
                    },
                    {
                      kind: 'split',
                      id: 'n10',
                      axis: 'y',
                      children: [
                        { kind: 'cell', id: 'n11' },
                        { kind: 'cell', id: 'n12' },
                        { kind: 'cell', id: 'n13' },
                        { kind: 'cell', id: 'n14' },
                        { kind: 'cell', id: 'n15' },
                      ],
                      sizes: [{ flex: 1 }, { flex: 1 }, { flex: 1 }, { flex: 1 }, { flex: 1 }],
                      dividers: [
                        { id: 'n16', kind: 'adjShelf' },
                        { id: 'n17', kind: 'adjShelf' },
                        { id: 'n18', kind: 'adjShelf' },
                        { id: 'n19', kind: 'adjShelf' },
                      ],
                    },
                  ],
                  sizes: [{ flex: 1 }, { flex: 1 }],
                  dividers: [{ id: 'n20', kind: 'partition', anchor: { to: 'slidingOverlap', index: 0 } }],
                },
              },
            ],
          },
        ],
        fronts: [
          {
            kind: 'sliding',
            id: 'n21',
            systemId: 'test-gemini-18',
            mount: 'inCarcass',
            tierId: 'n3',
            leafCount: 'auto',
            softClose: false,
            leaves: [],
          },
        ],
      },
    ],
    nextId: 22,
  };
}
