import type { ConfirmatSystem } from '@/core/catalog/types';
import { axisOf } from '@/core/geometry/axis6';
import { faceTowards } from '@/core/geometry/panelFrame';
import type { Vec3 } from '@/core/geometry/vec';
import { EPS } from '@/core/numeric/tolerance';
import type { HardwarePlacement, Hole, Panel } from '../types';
import { buttContact, type Contact, type PlacedPanel, plane } from './contact';
import { addHole, canDrill, drill } from './holes';

const SIDES = new Set<string>(['sideLeft', 'sideRight']);
const BETWEEN_SIDES = new Set<string>(['top', 'bottom', 'plinthFront', 'plinthRear', 'fixedShelf']);
const CROSS_PANELS = new Set<string>(['top', 'bottom', 'fixedShelf']);

export function cabinetContacts(panels: readonly PlacedPanel[]): Contact[] {
  const contacts: Contact[] = [];
  const hosts = panels.filter(
    ({ panel }) => SIDES.has(panel.role) || CROSS_PANELS.has(panel.role) || panel.role === 'partition',
  );
  const guests = panels.filter(
    ({ panel }) => SIDES.has(panel.role) || BETWEEN_SIDES.has(panel.role) || panel.role === 'partition',
  );
  for (const host of hosts) {
    for (const guest of guests) {
      if (!isButtJoint(host.panel, guest.panel)) continue;
      const contact = buttContact(host, guest);
      if (contact) contacts.push(contact);
    }
  }
  return contacts;
}

function isButtJoint(host: Panel, guest: Panel): boolean {
  const hostRole: string = host.role;
  const guestRole: string = guest.role;
  return (
    (SIDES.has(hostRole) && BETWEEN_SIDES.has(guestRole)) ||
    (hostRole === 'top' && SIDES.has(guestRole)) ||
    (CROSS_PANELS.has(hostRole) && guestRole === 'partition') ||
    (hostRole === 'partition' && guestRole === 'fixedShelf')
  );
}

export function fastenerPositions(start: number, end: number, inset: number, pitch: number, minimum: number): number[] {
  const span = end - start - 2 * inset;
  if (span <= EPS) return minimum < 2 && end > start ? [(start + end) / 2] : [];
  const count = Math.max(minimum, Math.ceil(span / pitch) + 1);
  return Array.from({ length: count }, (_, i) => start + inset + (i * span) / (count - 1));
}

interface Seat {
  readonly position: Vec3;
  readonly host: Hole;
  readonly guest: Hole;
}

function makeSeats(contact: Contact, system: ConfirmatSystem, positions: readonly number[]): Seat[] {
  const { host, guest, outward, at, run } = contact;
  const hostFace = faceTowards(host.panel.placement.axes, outward);
  const guestFace = faceTowards(guest.panel.placement.axes, outward);
  const axis = axisOf(outward);
  return positions.map((position) => {
    const hostPoint = { ...at, [run]: position };
    const guestPoint = { ...hostPoint, [axis]: plane(guest.box, outward) };
    return {
      position: hostPoint,
      host: drill(host.panel, hostFace, hostPoint, {
        dia: system.faceHole.dia,
        depth: 'through',
        cb: { dia: system.faceHole.countersinkDia },
        purpose: 'confirmat',
      }),
      guest: drill(guest.panel, guestFace, guestPoint, {
        dia: system.edgeHole.dia,
        depth: system.edgeHole.depth,
        purpose: 'confirmat',
      }),
    };
  });
}

function trySeats(contact: Contact, seats: readonly Seat[], hostHoles: Hole[], guestHoles: Hole[]): boolean {
  const host = [...hostHoles];
  const guest = [...guestHoles];
  for (const seat of seats) {
    if (!canDrill(contact.host.panel, seat.host, host) || !canDrill(contact.guest.panel, seat.guest, guest)) {
      return false;
    }
    addHole(host, seat.host);
    addHole(guest, seat.guest);
  }
  hostHoles.splice(0, hostHoles.length, ...host);
  guestHoles.splice(0, guestHoles.length, ...guest);
  return true;
}

/** Rezerwuje cały styk albo zwraca brak miejsca, bez pozostawiania częściowego zestawu otworów. */
export function placeConfirmats(
  contact: Contact,
  system: ConfirmatSystem,
  hostHoles: Hole[],
  guestHoles: Hole[],
): HardwarePlacement[] | undefined {
  const { start, end } = contact;
  const positions = fastenerPositions(start, end, system.endOffset, system.maxPitch, system.minPerJoint);
  if (positions.length < system.minPerJoint) return undefined;

  // Przesunięcie asymetryczne mija otwory po drugiej stronie tej samej przegrody.
  // Przesuwamy skrajne łączniki do środka, zachowując minimalne odsunięcie i maksymalny rozstaw.
  const shift = system.faceHole.countersinkDia + 2;
  const nominalSpan = end - start - 2 * system.endOffset;
  for (const [left, right] of [
    [0, 0],
    [shift, 2 * shift],
    [2 * shift, shift],
    [shift, 3 * shift],
    [3 * shift, shift],
  ] as const) {
    if (left + right >= nominalSpan) continue;
    const shifted = positions.map((position, i) => {
      const fraction = i / (positions.length - 1);
      return position + left * (1 - fraction) - right * fraction;
    });
    const seats = makeSeats(contact, system, shifted);
    if (!trySeats(contact, seats, hostHoles, guestHoles)) continue;

    const parts = [contact.host.panel.key, contact.guest.panel.key];
    return seats.flatMap<HardwarePlacement>(({ position }) => {
      const screw: HardwarePlacement = { itemId: system.screwItemId, position, assembly: { action: 'join', parts } };
      return contact.host.panel.role === 'bottom'
        ? [screw]
        : [screw, { itemId: system.capItemId, position, assembly: { action: 'finish', parts } }];
    });
  }
}
