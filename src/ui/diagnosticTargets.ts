import type { BuildResult, Diagnostic, PartKey } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3 } from '@/core/geometry/vec';
import type { Project } from '@/core/model/schema';
import { findFront } from '@/core/model/traverse';
import type { ViewModeKey } from '@/i18n/pl';
import { type EditorSelection, selectPart } from '@/ui/selection';

export interface ViewFocus {
  readonly id: number;
  readonly bounds: Box3;
  readonly tierId?: string;
}

function unionBoxes(boxes: readonly Box3[]): Box3 | undefined {
  if (!boxes.length) return undefined;
  return {
    min: {
      x: Math.min(...boxes.map(({ min }) => min.x)),
      y: Math.min(...boxes.map(({ min }) => min.y)),
      z: Math.min(...boxes.map(({ min }) => min.z)),
    },
    max: {
      x: Math.max(...boxes.map(({ max }) => max.x)),
      y: Math.max(...boxes.map(({ max }) => max.y)),
      z: Math.max(...boxes.map(({ max }) => max.z)),
    },
  };
}

export function diagnosticTargets(project: Project, design: BuildResult, diagnostic: Diagnostic | null) {
  const requestedParts = diagnostic?.targets.parts ?? [];
  const requestedNodes = new Set(diagnostic?.targets.nodes);
  const hingedFront = diagnostic?.ruleId.startsWith('hinge.')
    ? [...requestedNodes].map((id) => findFront(project, id)?.front).find((front) => front?.kind === 'hinged')
    : undefined;
  if (hingedFront) requestedNodes.add(hingedFront.covers);
  const parts = new Set<PartKey>(requestedParts);
  const nodes = new Set<string>();
  const nodeBoxes: Box3[] = [];
  const dividerBoxes: Box3[] = [];
  let tierId: string | undefined;
  let focusedSelection: EditorSelection | null = null;
  for (const layout of design.interiors) {
    for (const node of layout.nodes) {
      if (requestedNodes.has(node.id)) {
        tierId ??= layout.tierId;
        nodeBoxes.push(node.bounds);
        focusedSelection ??= { kind: 'cell', id: node.id };
      }
      if (requestedNodes.has(node.id) || (node.parentId && nodes.has(node.parentId))) nodes.add(node.id);
    }
    for (const divider of layout.dividers) {
      if (divider.partKey && parts.has(divider.partKey)) {
        tierId ??= layout.tierId;
        dividerBoxes.push(divider.bounds);
        focusedSelection = { kind: 'divider', id: divider.id };
      }
      if (divider.partKey && nodes.has(divider.nodeId)) parts.add(divider.partKey);
    }
    for (const rail of layout.rails) {
      if (nodes.has(rail.cellId)) parts.add(rail.key);
    }
  }
  const interiorBounds = unionBoxes([...nodeBoxes, ...dividerBoxes]);
  for (const front of design.sliding) {
    if (!requestedNodes.has(front.frontId)) continue;
    for (const leaf of front.leaves) if (leaf.fillingKey) parts.add(leaf.fillingKey);
  }
  const panels = design.panels.filter(({ key }) => parts.has(key) || requestedNodes.has(key.split('/')[0] ?? ''));
  for (const panel of panels) parts.add(panel.key);
  const areas = [...nodeBoxes, ...panels.map((panel) => panelWorldBox(panel.placement, panel))];
  const firstKey = requestedParts.find((key) => design.panels.some((panel) => key === panel.key)) ?? panels[0]?.key;
  const mode: ViewModeKey = tierId || hingedFront ? 'interior' : 'view3d';
  const selection: EditorSelection | null = hingedFront
    ? { kind: 'hingedFront', id: hingedFront.covers }
    : (focusedSelection ?? (firstKey ? selectPart(design, firstKey) : null));
  return {
    parts,
    nodes,
    areas,
    tierId,
    mode,
    selection,
    bounds: interiorBounds ?? unionBoxes(areas),
  };
}
