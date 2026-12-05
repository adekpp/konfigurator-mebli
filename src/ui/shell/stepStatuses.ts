import type { Diagnostic } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import type { StepKey } from '@/i18n/pl';

export type StepStatus = 'done' | 'warning' | 'error';
export type StepStatuses = Partial<Record<StepKey, StepStatus>>;

const STEPS_BY_AREA: Readonly<Record<string, StepKey>> = {
  niche: 'niche',
  carcass: 'dimensions',
  leg: 'dimensions',
  drawer: 'interior',
  hinge: 'interior',
  back: 'dimensions',
  body: 'dimensions',
  standUp: 'dimensions',
  'upright.height': 'dimensions',
  sliding: 'slidingDoors',
  layout: 'interior',
  shelf: 'interior',
  hanging: 'interior',
  partition: 'interior',
  catalog: 'materials',
  material: 'materials',
  rail: 'hardware',
  joint: 'hardware',
  wallFixing: 'hardware',
  part: 'export',
};

export function stepStatuses(project: Project, diagnostics: readonly Diagnostic[]): StepStatuses {
  const statuses: StepStatuses = {};
  if (project.units.length > 0) statuses.dimensions = 'done';
  if (project.units.some((unit) => unit.fronts.some((front) => front.kind === 'sliding')))
    statuses.slidingDoors = 'done';
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity === 'info') continue;
    const area = diagnostic.ruleId.split('.')[0] ?? '';
    const step = STEPS_BY_AREA[area] ?? 'summary';
    if (statuses[step] !== 'error') statuses[step] = diagnostic.severity;
    if (statuses.summary !== 'error') statuses.summary = diagnostic.severity;
    if (diagnostic.severity === 'error') statuses.export = 'error';
  }
  return statuses;
}
