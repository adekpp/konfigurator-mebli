import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Vector2 } from 'three';
import type { HardwareItem } from '@/core/catalog/types';

type Point3 = readonly [x: number, y: number, z: number];
type Finish = 'nickel' | 'zinc' | 'dark';

const finishes = {
  nickel: { color: '#b7c3ca', metalness: 0.62, roughness: 0.29 },
  zinc: { color: '#86979f', metalness: 0.48, roughness: 0.37 },
  dark: { color: '#303a41', metalness: 0.19, roughness: 0.49 },
} as const;

function parts() {
  const model = new Group();
  const materials = new Map<Finish, MeshStandardMaterial>();
  const add = (geometry: BoxGeometry | CylinderGeometry | LatheGeometry, at: Point3, finish: Finish) => {
    let material = materials.get(finish);
    if (!material) {
      material = new MeshStandardMaterial(finishes[finish]);
      materials.set(finish, material);
    }
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...at);
    model.add(mesh);
    return mesh;
  };
  const block = ([w, h, d]: Point3, at: Point3, finish: Finish = 'nickel') => add(new BoxGeometry(w, h, d), at, finish);
  const disc = (dia: number, h: number, at: Point3, finish: Finish) =>
    add(new CylinderGeometry(dia / 2, dia / 2, h, 16), at, finish);
  return { model, add, block, disc };
}

function crossPlate({ block, disc }: ReturnType<typeof parts>, x: number, y: number, gtv: boolean) {
  block([54, 2.4, 17], [x, y + 1.2, 0], 'zinc');
  block([22, 2.4, 45], [x + 5, y + 1.2, 0], 'zinc');
  block([37, gtv ? 4.5 : 6.1, 13], [x - 1, y + (gtv ? 4.65 : 5.45), 0]);
  for (const z of [-16, 16]) disc(5, 0.3, [x + 5, y + 2.45, z], 'dark');
}

/** Puszka Ø35, rozstaw 45 i zarys ramienia na podstawie kart obu producentów. */
function hinge(variant: string, gtv: boolean) {
  const pieces = parts();
  const { model, add, block, disc } = pieces;
  const depth = gtv ? 12 : 13;
  const bowl = [
    [0, -depth],
    [13.5, -depth],
    [17.5, -1.5],
    [17.5, 0],
    [15.2, 0],
    [13.3, -depth + 2.3],
    [0, -depth + 2.3],
  ].map(([r = 0, y = 0]) => new Vector2(r, y));
  add(new LatheGeometry(bowl, 24), [0, 0, 0], 'nickel').name = 'Puszka zawiasu';
  disc(20, 0.2, [0, 2.4 - depth, 0], 'zinc');
  const wingDepth = gtv ? 14 : 11;
  for (const sign of [-1, 1]) {
    block([24, 2, wingDepth], [8, -1, sign * (22.5 + (wingDepth - 10) / 2)]);
    block([16, 1.7, 13], [6.8, -1.2, sign * 15]);
    disc(5, 0.25, [9.5, 0.1, sign * 22.5], 'dark');
  }
  const crank = variant === 'inset' ? 16 : variant === 'half' ? 8 : 0;
  const rise = 3 + crank;
  const link = block([Math.hypot(16, rise), 5, 14], [20, 5 + rise / 2, 0], 'zinc');
  link.rotation.z = Math.atan2(rise, 16);
  block([39, 7, gtv ? 18 : 16], [47, 5 + rise, 0]).name = 'Ramię zawiasu';
  block([19, 2, 10], [52, 1 + rise, 0], 'dark');
  for (const x of [38, 56]) disc(5.5, 0.7, [x, 8.6 + rise, 0], 'zinc');
  for (const z of [-7.3, 7.3]) {
    disc(6, 2, [14, 4.7, z], 'nickel').rotation.x = Math.PI / 2;
  }
  if (gtv) crossPlate(pieces, 49, rise - 7, true);
  else block([7, 3.5, 9], [6, -0.5, 0], 'dark');
  return model;
}

function runners(length: number, blum: boolean) {
  const pair = new Group();
  for (const sign of [-1, 1]) {
    const { model, block, disc } = parts();
    const height = blum ? 33 : 45;
    const flange = blum ? 24 : 11;
    block([length, height, 2.4], [0, 0, 0], 'zinc').name = 'Szyna stała';
    for (const lip of [-1, 1]) block([length, 2.3, flange], [0, lip * (height / 2 - 1.15), flange / 2]);
    block([length * 0.9, height * 0.6, 3], [length * 0.25, 0, flange - 4]);
    block([length * 0.9, 3, 7], [length * 0.25, -height * 0.3, flange - 4], 'zinc');
    block([length * 0.86, height * 0.33, 2.8], [length * 0.49, 0.4, flange + 1], 'zinc');
    block([12, height * 0.48, 5], [length * 0.91, 0, flange + 1], 'dark');
    for (const face of [-1, 1]) {
      for (const at of [-0.39, -0.21, 0.04]) {
        const port = disc(4.5, 0.25, [length * at, 0, 1.25 * face], 'dark');
        port.rotateX(Math.PI / 2);
        port.scale.x = 2.6;
      }
    }
    if (blum) block([length * 0.24, 12, 12], [-length * 0.35, -6, 11], 'dark');
    model.position.z = sign * (blum ? 34 : 43);
    model.scale.z = -sign;
    pair.add(model);
  }
  return pair;
}

/** Własna geometria poglądowa w milimetrach. Długości i warianty wynikają z katalogu. */
export function systemsHardwareModel(item: HardwareItem): Group | undefined {
  if (item.kind === 'hinge') {
    const match = /^(blum-110|gtv-echc)-(full|half|inset)$/.exec(item.id);
    if (match?.[2]) return hinge(match[2], match[1] === 'gtv-echc');
  }
  if (item.kind === 'hingePlate' && item.id === 'blum-173l6100') {
    const plate = parts();
    crossPlate(plate, 0, 0, false);
    return plate.model;
  }
  if (item.kind === 'drawerRunnerPair') {
    const match = /^(gtv-h45-prestige|blum-578)-(\d{3})$/.exec(item.id);
    const length = Number(match?.[2]);
    if (length > 0) return runners(length, match?.[1] === 'blum-578');
  }
  return undefined;
}
