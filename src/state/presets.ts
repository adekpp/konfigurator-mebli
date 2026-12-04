import { decodeProjectFile } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import r1a from '../../fixtures/projects/R1a-szafa-przesuwna-2s.json';
import r1b from '../../fixtures/projects/R1b-szafa-przesuwna-3s.json';

function decodePreset(file: unknown): Project {
  const result = decodeProjectFile(file);
  if (!result.ok) throw new Error('Niepoprawny plik wzorca szafy.');
  return result.project;
}

export const presets = {
  r1a: decodePreset(r1a),
  r1b: decodePreset(r1b),
};
export type PresetKey = keyof typeof presets;
