import type { Catalog } from '@/core/catalog/types';
import type { HardwarePlacement, InteriorLayout, LinearPart, Panel, SlidingFrontLayout } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { buildBom } from './bom';
import { buildCutList } from './cutList';
import { identifyParts } from './labels';
import type { BuildOutputs } from './types';

export { cutDimensions } from './cutList';
export type { BillOfMaterials, BuildOutputs, CutListRow, PanelMachining } from './types';

interface OutputParts {
  readonly panels: readonly Panel[];
  readonly hardware: ReadonlyArray<Pick<HardwarePlacement, 'itemId'>>;
  readonly linear: readonly LinearPart[];
  readonly interiors?: readonly InteriorLayout[];
  readonly sliding?: readonly SlidingFrontLayout[];
}

/** Etykiety i zestawienia mają jedno źródło: formatki, okucia i obróbki rozmieszczone przez silnik. */
export function buildOutputs(project: Project, catalog: Catalog, parts: OutputParts): BuildOutputs {
  const { panels, linear } = parts;
  const metalSides =
    parts.interiors?.flatMap((l) => l.drawers.flatMap((d) => (d.metal ? [d.left, d.right] : []))) ?? [];
  const accessories = parts.interiors?.flatMap((layout) => layout.accessories?.map((a) => a.key) ?? []) ?? [];
  const legs = parts.interiors?.flatMap((l) => l.legs?.map((leg) => leg.key) ?? []) ?? [];
  const identities = identifyParts(project, panels, linear, parts.sliding, [...metalSides, ...accessories, ...legs]);
  const partLabels = Object.fromEntries([...identities].map(([key, { label }]) => [key, label]));
  return {
    partLabels,
    cutList: buildCutList(panels, catalog, identities),
    bom: buildBom({
      ...parts,
      catalog,
      partLabels,
      bandAllowance: project.cuttingService.bandAllowance,
      kerf: project.cuttingService.kerf,
    }),
    machining: panels.map(({ key, machining, grooves }) => ({
      partKey: key,
      label: partLabels[key] ?? key,
      operations: machining,
      ...(grooves && { grooves }),
    })),
  };
}
