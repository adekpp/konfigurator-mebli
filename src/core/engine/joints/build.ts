import type { Catalog } from '@/core/catalog/types';
import type { FurnitureUnit } from '@/core/model/schema';
import { hasRearSlidingFront } from '@/core/model/traverse';
import type { Diagnostic, HardwarePlacement, Hole, Panel } from '../types';
import { cabinetContacts, placeConfirmats } from './confirmats';
import { placed } from './contact';
import { placeBackNails, placeWallBrackets } from './fixings';
import { placeMinifix } from './minifix';
import { placeShelfPins } from './shelfPins';

const FRONT_BAND_ROLES = new Set<string>([
  'sideLeft',
  'sideRight',
  'top',
  'bottom',
  'partition',
  'fixedShelf',
  'adjShelf',
  'drawerLeft',
  'drawerRight',
  'drawerFront',
  'drawerBack',
]);
const DEFAULT_CONNECTOR_ID = 'konfirmat-7x50';
const REAR_VISIBLE_ROLES = new Set<string>([
  'sideLeft',
  'sideRight',
  'top',
  'bottom',
  'partition',
  'fixedShelf',
  'adjShelf',
]);

interface JoineryInput {
  readonly unit: FurnitureUnit;
  /** Wieńce pod nadstawkami są przykryte, kątowniki ścienne montuje się na górnym korpusie kolumny. */
  readonly topOfColumn?: boolean;
  readonly panels: readonly Panel[];
  readonly catalog: Catalog;
  readonly interiorRear: number;
  readonly interiorFront: number;
  readonly rearVisible?: boolean;
}

function edgeBands(unit: FurnitureUnit, panel: Panel, rearVisible: boolean): Panel['edges'] {
  const edges = { ...panel.edges };
  if (!panel.unbanded && FRONT_BAND_ROLES.has(panel.role)) edges.D1 = unit.materials.edgeThin;
  if (rearVisible && REAR_VISIBLE_ROLES.has(panel.role)) edges.D2 = unit.materials.edgeThin;
  if (panel.role === 'drawerFacade') {
    for (const edge of ['D1', 'D2', 'S1', 'S2'] as const)
      edges[edge] = unit.materials.edgeThick ?? unit.materials.edgeThin;
  }
  if (unit.construction.top === 'over') {
    if (panel.role === 'top') edges.S1 = edges.S2 = unit.materials.edgeThin;
  } else {
    if (panel.role === 'sideLeft') edges.S1 = unit.materials.edgeThin;
    if (panel.role === 'sideRight') edges.S2 = unit.materials.edgeThin;
  }
  const override = unit.overrides?.[panel.key]?.edges;
  if (override) {
    for (const edge of ['D1', 'D2', 'S1', 'S2'] as const) {
      const band = override[edge];
      if (band === null) delete edges[edge];
      else if (band !== undefined) edges[edge] = band;
    }
  }
  return edges;
}

export function buildJoinery(input: JoineryInput): {
  readonly panels: readonly Panel[];
  readonly hardware: readonly HardwarePlacement[];
  readonly diagnostics: readonly Diagnostic[];
} {
  const { unit, panels, catalog, interiorRear, interiorFront, rearVisible = false } = input;
  const placement = panels.map(placed);
  const hardware: HardwarePlacement[] = [];
  const diagnostics: Diagnostic[] = [];
  const holes = new Map(panels.map((panel) => [panel.key, [...panel.machining]]));
  function holesOf(panel: Panel): Hole[] {
    const found = holes.get(panel.key);
    if (!found) throw new Error(`Brak formatki ${panel.key}`);
    return found;
  }

  const connectorId = unit.construction.connector?.systemId ?? DEFAULT_CONNECTOR_ID;
  const connector = catalog.connector(connectorId);
  const contacts = cabinetContacts(placement);
  if (!connector && contacts.length > 0) {
    diagnostics.push({
      ruleId: 'catalog.missingConnector',
      severity: 'error',
      key: 'catalog.missingConnector',
      params: { id: connectorId },
      targets: { nodes: [unit.id] },
    });
  }
  if (connector) {
    for (const contact of contacts) {
      const { host, guest } = contact;
      const pieces =
        connector.kind === 'cam'
          ? placeMinifix(contact, connector, catalog, holesOf(host.panel), holesOf(guest.panel))
          : placeConfirmats(contact, connector, holesOf(host.panel), holesOf(guest.panel));
      if (pieces) hardware.push(...pieces);
      else {
        diagnostics.push({
          ruleId: 'joint.minConnectors',
          severity: 'error',
          key: 'joint.minConnectors',
          params: { min: connector.kind === 'cam' ? 2 : connector.minPerJoint },
          targets: { parts: [host.panel.key, guest.panel.key] },
        });
      }
    }
  }

  const pinSystem = catalog.data.shelfPins[0];
  if (pinSystem) {
    const pins = placeShelfPins(placement, pinSystem, interiorRear, interiorFront, holesOf);
    hardware.push(...pins.hardware);
    for (const part of pins.unsupported) {
      diagnostics.push({
        ruleId: 'shelf.pinFit',
        severity: 'error',
        key: 'shelf.pinFit',
        params: {},
        targets: { parts: [part] },
      });
    }
  }

  if (unit.construction.back?.kind !== 'groove') hardware.push(...placeBackNails(placement, catalog));
  if ((input.topOfColumn ?? true) && (unit.construction.wallFixing ?? true) && !hasRearSlidingFront(unit))
    hardware.push(...placeWallBrackets(placement, catalog));
  return {
    panels: panels.map((panel) => ({
      ...panel,
      edges: edgeBands(unit, panel, rearVisible),
      machining: holesOf(panel),
    })),
    hardware,
    diagnostics,
  };
}
