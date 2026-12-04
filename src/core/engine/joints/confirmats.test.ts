import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { createPanel } from '../parts/panel';
import type { Hole } from '../types';
import { fastenerPositions, placeConfirmats } from './confirmats';
import { buttContact, placed } from './contact';
import { canDrill } from './holes';

function testConnector() {
  const system = defaultCatalog.connector('konfirmat-7x50');
  if (system?.kind !== 'confirmat') throw new Error('Brak konfirmatu w katalogu');
  return system;
}

describe('konfirmat 7×50', () => {
  it('assumption: rozstaw 37 mm od końców, maksymalnie 224 mm między złączami (#56)', () => {
    // https://woodweb.com/knowledge_base/How_many_confirmats.html, research 02 [WW2], przyjęty przypadek 647 mm.
    const system = testConnector();
    const points = fastenerPositions(3, 650, system.endOffset, system.maxPitch, 2);
    expect(points).toHaveLength(4);
    expect(points[0]).toBe(40);
    expect(points[3]).toBe(613);
    expect(points.every((point, index) => index === 0 || point - (points[index - 1] ?? point) <= 224)).toBe(true);
  });

  it('przelicza otwór w licu i otwór w czole na ich własne ramy', () => {
    const host = placed(
      createPanel({
        key: 'bok',
        role: 'sideLeft',
        boardId: 'plyta',
        l: 2300,
        w: 647,
        t: 18,
        min: { x: 0, y: 0, z: 3 },
      }),
    );
    const guest = placed(
      createPanel({
        key: 'wieniec',
        role: 'top',
        boardId: 'plyta',
        l: 1564,
        w: 647,
        t: 18,
        min: { x: 18, y: 2282, z: 3 },
      }),
    );
    const contact = buttContact(host, guest);
    if (!contact) throw new Error('Brak styku wieńca z bokiem');
    const hostHoles: Hole[] = [];
    const guestHoles: Hole[] = [];
    const hardware = placeConfirmats(contact, testConnector(), hostHoles, guestHoles);
    expect(hardware).toHaveLength(8);
    expect(hostHoles[0]).toMatchObject({ face: 'B', x: 9, y: 610, z: 0, dia: 7, depth: 'through', cb: { dia: 10 } });
    expect(guestHoles[0]).toMatchObject({ face: 'S2', x: 1564, y: 610, z: 9, dia: 5, depth: 35 });
    expect(hostHoles.every((hole, index) => canDrill(host.panel, hole, hostHoles.slice(0, index)))).toBe(true);
    expect(guestHoles.every((hole, index) => canDrill(guest.panel, hole, guestHoles.slice(0, index)))).toBe(true);
  });
});
