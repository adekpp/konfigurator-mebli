import type { Rule, RuleInput } from './rule';
import { backSplit } from './rules/backSplit';
import { catalogUnverified } from './rules/catalogUnverified';
import { drawerFacadeClearance } from './rules/drawerFacadeClearance';
import { drawerMounting } from './rules/drawerMounting';
import { drawerWeight } from './rules/drawerWeight';
import { hangingDepth } from './rules/hangingDepth';
import { leafLimits } from './rules/leafLimits';
import { partitionUnderOverlap } from './rules/partitionUnderOverlap';
import { partProduction } from './rules/partProduction';
import { railClearance } from './rules/railClearance';
import { shelfSag } from './rules/shelfSag';
import { standUp } from './rules/standUp';
import { wallFixing } from './rules/wallFixing';

const RULES: readonly Rule[] = [
  shelfSag,
  hangingDepth,
  railClearance,
  backSplit,
  standUp,
  leafLimits,
  drawerWeight,
  drawerMounting,
  drawerFacadeClearance,
  partitionUnderOverlap,
  partProduction,
  wallFixing,
  catalogUnverified,
];

export function validateBuild(input: RuleInput) {
  return RULES.flatMap((rule) => rule(input));
}
