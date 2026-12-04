import type { ShelfPinSystem } from '@/core/catalog/types';
import { faceTowards } from '@/core/geometry/panelFrame';
import { EPS } from '@/core/numeric/tolerance';
import type { HardwarePlacement, Hole, Panel } from '../types';
import type { PlacedPanel } from './contact';
import { addHole, canDrill, drill } from './holes';

const SUPPORT_ROLES = new Set<string>(['sideLeft', 'sideRight', 'partition']);
const SHELF_CLEARANCE = 2;
const EXTRA_LEVELS = 3;

interface Seat {
  readonly host: PlacedPanel;
  readonly towardsShelf: '+x' | '-x';
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function findSeats(
  shelf: PlacedPanel,
  hosts: readonly PlacedPanel[],
  system: ShelfPinSystem,
  rear: number,
  front: number,
): Seat[] {
  const y = shelf.box.min.y - system.holeDia / 2;
  const z0 = rear + system.rowOffset.back;
  const z1 = front - system.rowOffset.front;
  if (z1 <= z0 || z0 < shelf.box.min.z - EPS || z1 > shelf.box.max.z + EPS) return [];

  const candidates = hosts.filter(({ box }) => y > box.min.y && y < box.max.y && z0 > box.min.z && z1 < box.max.z);
  const left = candidates.find(({ box }) => {
    const gap = shelf.box.min.x - box.max.x;
    return gap >= -EPS && gap <= SHELF_CLEARANCE + EPS;
  });
  const right = candidates.find(({ box }) => {
    const gap = box.min.x - shelf.box.max.x;
    return gap >= -EPS && gap <= SHELF_CLEARANCE + EPS;
  });
  if (!left || !right) return [];

  return [
    { host: left, towardsShelf: '+x', x: left.box.max.x, y, z: z0 },
    { host: left, towardsShelf: '+x', x: left.box.max.x, y, z: z1 },
    { host: right, towardsShelf: '-x', x: right.box.min.x, y, z: z0 },
    { host: right, towardsShelf: '-x', x: right.box.min.x, y, z: z1 },
  ];
}

function pinHole(seat: Seat, system: ShelfPinSystem, delta: number): Hole {
  const { panel } = seat.host;
  return drill(
    panel,
    faceTowards(panel.placement.axes, seat.towardsShelf),
    { x: seat.x, y: seat.y + delta, z: seat.z },
    { dia: system.holeDia, depth: Math.min(system.holeDepth, panel.t - system.holeDia), purpose: 'shelfPin' },
  );
}

export function placeShelfPins(
  panels: readonly PlacedPanel[],
  system: ShelfPinSystem,
  rear: number,
  front: number,
  holesOf: (panel: Panel) => Hole[],
): { readonly hardware: readonly HardwarePlacement[]; readonly unsupported: readonly string[] } {
  const hosts = panels.filter(({ panel }) => SUPPORT_ROLES.has(panel.role));
  const shelves = panels.filter(({ panel }) => String(panel.role) === 'adjShelf');
  const hardware: HardwarePlacement[] = [];
  const unsupported: string[] = [];
  const accepted: Seat[] = [];
  for (const shelf of shelves) {
    const seats = findSeats(shelf, hosts, system, rear, front);
    if (seats.length !== system.pinsPerShelf) {
      unsupported.push(shelf.panel.key);
      continue;
    }

    const holes = seats.map((seat) => ({
      seat,
      hole: pinHole(seat, system, 0),
      existing: holesOf(seat.host.panel),
    }));
    if (!holes.every(({ seat, hole, existing }) => canDrill(seat.host.panel, hole, existing))) {
      unsupported.push(shelf.panel.key);
      continue;
    }
    for (const { seat, hole, existing } of holes) {
      accepted.push(seat);
      addHole(existing, hole);
      hardware.push({
        itemId: system.pinItemId,
        position: { x: seat.x, y: seat.y, z: seat.z },
        assembly: { action: 'shelf', parts: [shelf.panel.key, seat.host.panel.key] },
      });
    }
  }

  // Najpierw otwory pod bieżące półki, potem dodatkowe pozycje w rastrze, jeśli mają miejsce.
  for (const seat of accepted) {
    const existing = holesOf(seat.host.panel);
    for (let level = 1; level <= EXTRA_LEVELS; level++) {
      for (const sign of [-1, 1]) {
        const hole = pinHole(seat, system, sign * level * system.pitch);
        if (canDrill(seat.host.panel, hole, existing)) addHole(existing, hole);
      }
    }
  }
  return { hardware, unsupported };
}
