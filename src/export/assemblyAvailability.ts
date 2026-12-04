import type { AssemblyPlan } from '@/core/assembly/types';
import type { Project } from '@/core/model/schema';

/** Powód pominięcia instrukcji całego projektu, wspólny dla ekranu eksportu i odbiorcy paczki. */
export function assemblyLimitations(project: Project, plan: AssemblyPlan): string[] {
  if (plan.blockers.length) {
    const codes = new Map(project.units.map((unit) => [unit.id, unit.code]));
    return plan.blockers.map((blocker) => `${codes.get(blocker.unitId) ?? blocker.unitId} — ${blocker.message}`);
  }
  return plan.steps.length ? [] : ['Projekt nie zawiera kroków montażu.'];
}
