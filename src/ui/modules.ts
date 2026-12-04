import type { Body, FurnitureUnit, Project, Tier } from '@/core/model/schema';
import { moduleCode } from '@/core/outputs/labels';

export interface EditorModule {
  unit: FurnitureUnit;
  body: Body;
  tier: Tier;
  code: string;
}

/** Korzysta z projektu także wtedy, gdy podane wymiary uniemożliwiają zbudowanie geometrii. */
export function editorModules(project: Project): EditorModule[] {
  return project.units.flatMap((unit) =>
    unit.bodies.flatMap((body, b) => body.tiers.map((tier, t) => ({ unit, body, tier, code: moduleCode(unit, b, t) }))),
  );
}
