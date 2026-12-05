import { diagnostic, type Rule } from '../rule';

export const catalogUnverified: Rule = ({ catalog, project, result }) => {
  const ids = new Set<string>();
  const hardware = new Set(result.hardware.map(({ itemId }) => itemId));
  const preset = project.cuttingService.presetId;
  if (preset) ids.add(preset);
  for (const panel of result.panels) {
    ids.add(panel.boardId);
    for (const band of Object.values(panel.edges)) ids.add(band);
  }
  for (const part of result.linear) ids.add(part.itemId);
  for (const system of catalog.data.connectors) {
    if (hardware.has(system.kind === 'confirmat' ? system.screwItemId : system.boltItemId)) ids.add(system.id);
  }
  for (const system of catalog.data.shelfPins) {
    if (hardware.has(system.pinItemId)) ids.add(system.id);
  }
  for (const system of catalog.data.wallFixings) {
    if (hardware.has(system.bracketItemId)) ids.add(system.id);
  }
  for (const layout of result.sliding) {
    ids.add(layout.systemId);
    for (const leaf of layout.leaves) for (const part of leaf.fillings) ids.add(part.materialId);
  }
  for (const layout of result.interiors) {
    for (const rail of layout.rails) ids.add(rail.systemId);
    for (const drawer of layout.drawers) ids.add(drawer.systemId);
    for (const leaf of layout.hinged ?? []) ids.add(leaf.systemId);
  }
  for (const item of hardware) ids.add(item);
  return [...ids].sort().flatMap((id) => {
    const entry = catalog.find(id)?.entry;
    return entry?.verified === false ? [diagnostic('catalog.unverified', 'info', { id, name: entry.name }, {})] : [];
  });
};
