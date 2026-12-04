import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, Diagnostic } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import type { BuildOutputs } from '@/core/outputs/types';

export interface RuleInput {
  readonly project: Project;
  readonly catalog: Catalog;
  readonly result: Omit<BuildResult, keyof BuildOutputs>;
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
