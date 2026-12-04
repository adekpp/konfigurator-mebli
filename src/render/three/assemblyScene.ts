import type { AssemblyStep } from '@/core/assembly/types';
import type { BuildResult } from '@/core/engine/types';
import { buildSceneModel, type SceneCatalog } from '@/render/scene/buildSceneModel';

/** Ta sama geometria formatek, drążków i profili co w podglądzie mebla. */
export function assemblyBoxes(design: BuildResult, catalog: SceneCatalog) {
  const model = buildSceneModel(design, catalog);
  return [...model.panels, ...model.profiles];
}

/** Przygotowane skrzydło wraca do korpusu dopiero na odpowiednim torze w P9. */
export function visibleParts(step: AssemblyStep, fitted: Set<string>) {
  const fresh = new Set(step.parts.filter((part) => part.state === 'new').map((part) => part.key));
  if (step.action === 'hang') {
    for (const { key } of step.parts) if (/\/SK\d+-/.test(key)) fresh.add(key);
  }
  if (step.titleKey === 'assembly.drawerInsert' || step.titleKey === 'assembly.metalDrawerInsert') {
    for (const { key } of step.parts) fresh.add(key);
  }
  const loose = ['P0', 'P1', 'P2', 'P3'].includes(step.phase);
  const visible = new Set(loose ? [] : fitted);
  if (step.camera.workpiece) {
    const prefix = `${step.camera.workpiece}/`;
    for (const key of visible) if (!key.startsWith(prefix)) visible.delete(key);
  }
  for (const { key } of step.parts) visible.add(key);
  if (!loose) for (const key of fresh) fitted.add(key);
  return { fresh, visible };
}
