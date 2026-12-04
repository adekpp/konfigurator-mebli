import type { CamSystem, Catalog, HardwareItem } from '@/core/catalog/types';
import { axisOf, negate, signOf } from '@/core/geometry/axis6';
import { faceTowards } from '@/core/geometry/panelFrame';
import type { HardwarePlacement, Hole, Panel } from '../types';
import { type Contact, plane } from './contact';
import { canDrill, drill } from './holes';

interface Seat {
  readonly host: Hole;
  readonly guest: readonly Hole[];
  readonly hardware: readonly HardwarePlacement[];
}

/** Puszka i kanał jej trzpienia celowo przecinają się. Sprawdzamy je wspólnie względem obcych obróbek. */
function available(panel: Panel, hole: Hole, prior: readonly Hole[]) {
  return (
    canDrill(panel, hole, prior) &&
    !prior.some((h) => h.face === hole.face && h.x === hole.x && h.y === hole.y && h.z === hole.z)
  );
}

export function placeMinifix(
  contact: Contact,
  system: CamSystem,
  catalog: Catalog,
  hostHoles: Hole[],
  guestHoles: Hole[],
): HardwarePlacement[] | undefined {
  const { host, guest, outward, run, start, end } = contact;
  const housing = system.housingItemIds
    .map((id) => catalog.item(id))
    .filter(
      (h): h is Extract<HardwareItem, { kind: 'camHousing' }> =>
        h?.kind === 'camHousing' && h.minPanel <= guest.panel.t,
    )
    .sort((a, b) => b.minPanel - a.minPanel)[0];
  const bolt = catalog.item(system.boltItemId);
  const dowel = catalog.item(system.dowelItemId);
  if (
    !housing ||
    bolt?.kind !== 'camBolt' ||
    dowel?.kind !== 'woodDowel' ||
    host.panel.t - Math.max(system.boltPilotDepth, system.dowelFaceDepth) < 3 ||
    system.dowelEdgeDepth + system.dowelFaceDepth <= dowel.l
  )
    return undefined;
  const { axis, boreDepth, boreDia, id: housingId } = housing;
  const { b, pilotDia, edgeDia } = bolt;
  const dowelDia = dowel.d;
  const guestFace = guest.panel.role === 'plinthFront' || guest.panel.role === 'plinthRear' ? 'B' : 'A';
  const faceDirection = guestFace === 'A' ? guest.panel.placement.axes.n : negate(guest.panel.placement.axes.n);
  const tAxis = axisOf(faceDirection);
  const edgeAxis = axisOf(outward);
  const flank = plane(guest.box, faceDirection);
  const parts = [host.panel.key, guest.panel.key];

  function seat(kind: 'cam' | 'dowel', at: number): Seat {
    const axisDepth = kind === 'cam' ? axis : guest.panel.t / 2;
    const edgePoint = {
      ...contact.at,
      [run]: at,
      [edgeAxis]: plane(guest.box, outward),
      [tAxis]: flank - signOf(faceDirection) * axisDepth,
    };
    const hostPoint = { ...edgePoint, [edgeAxis]: plane(host.box, negate(outward)) };
    const cupPoint = { ...edgePoint, [edgeAxis]: edgePoint[edgeAxis] - signOf(outward) * b, [tAxis]: flank };
    const purpose = kind === 'cam' ? 'camBolt' : 'woodDowel';
    const pilot = drill(host.panel, faceTowards(host.panel.placement.axes, negate(outward)), hostPoint, {
      dia: kind === 'cam' ? pilotDia : dowelDia,
      depth: kind === 'cam' ? system.boltPilotDepth : system.dowelFaceDepth,
      purpose,
    });
    const edge = drill(guest.panel, faceTowards(guest.panel.placement.axes, outward), edgePoint, {
      dia: kind === 'cam' ? edgeDia : dowelDia,
      depth: kind === 'cam' ? b : system.dowelEdgeDepth,
      purpose: kind === 'cam' ? 'camChannel' : purpose,
    });
    const hardware: HardwarePlacement[] = [
      {
        itemId: kind === 'cam' ? system.boltItemId : system.dowelItemId,
        position: hostPoint,
        assembly: { action: 'camMount', parts, access: negate(outward) },
      },
    ];
    if (kind === 'dowel') return { host: pilot, guest: [edge], hardware };
    const cup = drill(guest.panel, guestFace, cupPoint, { dia: boreDia, depth: boreDepth, purpose: 'camHousing' });
    hardware.push({
      itemId: housingId,
      position: cupPoint,
      assembly: { action: 'join', parts, access: faceDirection },
    });
    return { host: pilot, guest: [edge, cup], hardware };
  }

  const hosts = [...hostHoles],
    guests = [...guestHoles],
    hardware: HardwarePlacement[] = [];
  const count = Math.max(2, Math.ceil((end - start) / system.pairSpan));
  const span = (end - start) / count;
  for (let i = 0; i < count; i++) {
    const from = start + i * span;
    for (const [kind, fraction] of [
      ['cam', 0.25],
      ['dowel', 0.75],
    ] as const) {
      let found: Seat | undefined;
      for (const shift of [0, 8, -8, 16, -16, 24, -24, 32, -32]) {
        const position = from + fraction * span + shift;
        if (position < from + 8 || position > from + span - 8) continue;
        const candidate = seat(kind, position);
        if (
          available(host.panel, candidate.host, hosts) &&
          candidate.guest.every((h) => available(guest.panel, h, guests))
        ) {
          found = candidate;
          break;
        }
      }
      if (!found) return undefined;
      hosts.push(found.host);
      guests.push(...found.guest);
      hardware.push(...found.hardware);
    }
  }
  hostHoles.push(...hosts.slice(hostHoles.length));
  guestHoles.push(...guests.slice(guestHoles.length));
  return hardware;
}
