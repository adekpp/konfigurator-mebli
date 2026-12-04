import type { Catalog } from '@/core/catalog/types';
import type { BuildGeometry, Diagnostic } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';

export interface RuleInput {
  readonly project: Project;
  readonly catalog: Catalog;
  readonly result: BuildGeometry;
}

export type Rule = (input: RuleInput) => readonly Diagnostic[];

export function diagnostic(
  ruleId: string,
  severity: Diagnostic['severity'],
  params: Diagnostic['params'],
  targets: Diagnostic['targets'],
): Diagnostic {
  return { ruleId, key: ruleId, severity, params, targets };
}
