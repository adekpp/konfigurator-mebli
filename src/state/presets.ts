import { decodeProjectFile } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import r1a from '../../fixtures/projects/R1a-szafa-przesuwna-2s.json';
import r1b from '../../fixtures/projects/R1b-szafa-przesuwna-3s.json';
import r2 from '../../fixtures/projects/R2-bryly-z-szufladami.json';
import r3 from '../../fixtures/projects/R3-szafa-uchylna.json';
import r4 from '../../fixtures/projects/R4-zabudowa-wnekowa.json';
import r5 from '../../fixtures/projects/R5-regal.json';
import r6 from '../../fixtures/projects/R6-komoda.json';
import r7 from '../../fixtures/projects/R7-rtv.json';

function decodePreset(file: unknown): Project {
  const result = decodeProjectFile(file);
  if (!result.ok) throw new Error('Niepoprawny plik wzorca szafy.');
  return result.project;
}

const example = decodePreset(r1a);
const empty: Project = {
  ...example,
  id: 'pusta-szafa',
  name: 'Pusta szafa',
  units: example.units.map((unit) => ({
    ...unit,
    fronts: [],
    bodies: unit.bodies.map((body) => ({
      ...body,
      tiers: body.tiers.map((tier) => ({ ...tier, interior: { id: tier.interior.id, kind: 'cell' } })),
    })),
  })),
};

export const presets = {
  r1a: example,
  r1b: decodePreset(r1b),
  r2: decodePreset(r2),
  r3: decodePreset(r3),
  r4: decodePreset(r4),
  r5: decodePreset(r5),
  r6: decodePreset(r6),
  r7: decodePreset(r7),
  empty,
};
export type PresetKey = keyof typeof presets;
