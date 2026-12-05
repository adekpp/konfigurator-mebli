import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Vector2 } from 'three';
import { grassDynaproSystem } from '@/catalog/drawers/grassDynapro';
import { hettichQuadroSystem } from '@/catalog/drawers/hettichQuadro';
import type { HardwareItem } from '@/core/catalog/types';
import { rayPull } from '@/render/scene/rayPull';

type Point3 = readonly [x: number, y: number, z: number];
type Finish = 'nickel' | 'zinc' | 'dark' | 'green' | 'wheel';

const finishes = {
  nickel: { color: '#b7c3ca', metalness: 0.62, roughness: 0.29 },
  zinc: { color: '#86979f', metalness: 0.48, roughness: 0.37 },
  dark: { color: '#303a41', metalness: 0.19, roughness: 0.49 },
  green: { color: '#328653', metalness: 0.1, roughness: 0.38 },
  wheel: { color: '#b5a182', metalness: 0.1, roughness: 0.36 },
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

/** Puszka Ø35, cechy ramienia i rozstaw skrzydełek na podstawie kart producentów. */
function hinge(variant: string, series: string) {
  const pieces = parts();
  const { model, add, block, disc } = pieces;
  const gtv = series === 'gtv-echc';
  const sensys = series === 'hettich-sensys';
  const depth = sensys ? 12.8 : gtv ? 12 : 13;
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
  const wingSpacing = sensys ? 26 : 22.5;
  const screwOffset = sensys ? 5.5 : 9.5;
  for (const sign of [-1, 1]) {
    block([24, 2, wingDepth], [screwOffset, -1, sign * (wingSpacing + (wingDepth - 10) / 2)]);
    block([16, 1.7, 13], [6.8, -1.2, sign * 15]);
    disc(5, 0.25, [screwOffset, 0.1, sign * wingSpacing], 'dark').name = 'Mocowanie puszki';
  }
  const crank = variant === 'inset' ? 16 : variant === 'half' ? 8 : 0;
  const rise = 3 + crank;
  const link = block([Math.hypot(16, rise), 5, 14], [20, 5 + rise / 2, 0], 'zinc');
  link.rotation.z = Math.atan2(rise, 16);
  block([sensys ? 45 : 39, 7, gtv ? 18 : 16], [sensys ? 49.5 : 47, 5 + rise, 0]).name = 'Ramię zawiasu';
  block([19, 2, 10], [52, 1 + rise, 0], 'dark');
  for (const x of [38, 56]) disc(5.5, 0.7, [x, 8.6 + rise, 0], 'zinc');
  for (const z of [-7.3, 7.3]) {
    disc(6, 2, [14, 4.7, z], 'nickel').rotation.x = Math.PI / 2;
  }
  if (sensys) {
    block([16, 4, 17], [29, 7 + rise, 0], 'zinc').name = 'Obudowa Silent System';
    block([10, 2, 13], [66, 2.5 + rise, 0], 'dark').name = 'Zatrzask prowadnika';
  } else if (gtv) crossPlate(pieces, 49, rise - 7, true);
  else block([7, 3.5, 9], [6, -0.5, 0], 'dark');
  return model;
}

/** Własny obrys rozpoznawczy wózków pokazanych w instrukcji Factor / Focus II producenta. */
function carriage(bottom: boolean) {
  const { model, add, block, disc } = parts();
  if (bottom) {
    block([25, 52, 2.3], [0, 13, 0], 'zinc').name = 'Płyta regulowana';
    for (const y of [10, 35]) {
      block([44, 8, 2], [0, y, -1.4], 'nickel');
      for (const x of [-16, 16]) disc(4.5, 0.3, [x, y, -2.45], 'dark').rotateX(Math.PI / 2);
    }
    disc(4.5, 19, [0, 39, 2], 'zinc').name = 'Śruba regulacji wysokości';
    const section = [
      [0, -4.5],
      [12, -4.5],
      [14, -3.2],
      [12.5, 0],
      [14, 3.2],
      [12, 4.5],
      [0, 4.5],
    ].map(([r = 0, y = 0]) => new Vector2(r, y));
    const wheel = add(new LatheGeometry(section, 32), [0, -14, 6], 'wheel');
    wheel.name = 'Rolka wklęsła';
    wheel.rotateX(Math.PI / 2);
    disc(11, 0.7, [0, -14, 10.55], 'green').rotateX(Math.PI / 2);
    disc(5.5, 1.1, [0, -14, 11], 'nickel').rotateX(Math.PI / 2);
  } else {
    block([46, 2, 19], [0, 0, 1], 'zinc').name = 'Mostek stalowy';
    for (const x of [-17, 17]) {
      block([11, 16, 2], [x, -7, 9.5], 'zinc');
      disc(4.4, 0.3, [x, -9, 10.55], 'dark').rotateX(Math.PI / 2);
    }
    for (const x of [-12, 12]) {
      disc(19, 7, [x, 5, -4], 'green').name = 'Rolka prowadząca';
      disc(12.5, 0.7, [x, 8.8, -4], 'nickel');
    }
  }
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

/** Prowadnica pod dnem, z blachą mocującą, zagiętym torem i wysuniętym członem. */
function concealedRunners(itemId: string): Group | undefined {
  const dynapro = itemId.startsWith('grass-dynapro-');
  const system = dynapro ? grassDynaproSystem : hettichQuadroSystem;
  const spec = system.undermount;
  const variant = spec && system.variants.find(({ itemId: id }) => id === itemId);
  if (!spec || !variant) return undefined;

  const { nl, screwOffsets } = variant;
  const { runnerWidth: width } = spec;
  const { profileHeight: height } = system;
  const pair = new Group();
  for (const sign of [-1, 1]) {
    const { model, block, disc } = parts();
    const flangeY = 2 - height / 2;
    block([nl, height, 1.8], [0, 0, 0], 'zinc').name = 'Boczna blacha mocująca';
    block([nl, 2, width], [0, flangeY, width / 2], 'zinc').name = 'Tor stały pod dnem';
    block([nl, 7, 1.8], [0, flangeY + 4, width - 0.9]);
    block([nl * 0.87, 11, width * 0.55], [nl * 0.09, flangeY + 7, width * 0.67]).name = 'Tor pośredni';
    block([nl * 0.84, 9.5, width * 0.42], [nl * 0.23, flangeY + 15, width * 0.66]).name = 'Tor wysuwany';
    for (const fromFront of screwOffsets) {
      const x = nl / 2 - fromFront;
      for (const face of [-1, 1]) {
        const row = disc(4.5, 0.24, [x, height * 0.27, face], 'dark');
        row.rotateX(Math.PI / 2);
        row.scale.x = dynapro ? 1 : 1.25;
        disc(4.1, 0.24, [x, height * 0.27 - 12, face], 'dark').rotateX(Math.PI / 2);
      }
    }
    block(
      [dynapro ? nl * 0.12 : nl * 0.26, 9, width * 0.36],
      [nl * (dynapro ? 0.36 : 0.17), flangeY + 8, width * 0.36],
      'dark',
    ).name = 'Amortyzator domyku';
    if (!dynapro) {
      block([8, 8, 3], [-nl * 0.18, flangeY + 19, width * 0.7]).name = 'Tylny trzpień';
    }
    model.position.z = sign * 45;
    model.scale.z = -sign;
    pair.add(model);
  }
  return pair;
}

/** Własna geometria poglądowa w milimetrach. Długości i warianty wynikają z katalogu. */
export function systemsHardwareModel(item: HardwareItem): Group | undefined {
  if (item.kind === 'hinge') {
    const match = /^(blum-110|gtv-echc|hettich-sensys)-(full|half|inset)$/.exec(item.id);
    if (match?.[1] && match[2]) return hinge(match[2], match[1]);
  }
  if (item.kind === 'hingePlate' && (item.id === 'blum-173l6100' || item.id === 'hettich-9071575')) {
    const plate = parts();
    crossPlate(plate, 0, 0, false);
    if (item.id === 'hettich-9071575') {
      plate.block([28, 1.5, 10], [3, 9.25, 0], 'zinc');
      for (const z of [-16, 16]) plate.disc(4.5, 0.5, [5, 2.5, z], 'dark').scale.z = 1.45;
    }
    return plate.model;
  }
  if (item.kind === 'drawerRunnerPair') {
    const match = /^(gtv-h45-prestige|blum-578)-(\d{3})$/.exec(item.id);
    const length = Number(match?.[2]);
    return length > 0 ? runners(length, match?.[1] === 'blum-578') : concealedRunners(item.id);
  }
  if (item.kind === 'slidingKit' && (item.id === 'gemini-wozek-dolny-wd18c' || item.id === 'gemini-wozek-gorny-focus'))
    return carriage(item.id === 'gemini-wozek-dolny-wd18c');
  if (item.kind === 'frontPull') {
    const model = new Group();
    const materials = new Map<string, MeshStandardMaterial>();
    for (const { centre, size, color } of rayPull(item)) {
      const material = materials.get(color) ?? new MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.38 });
      materials.set(color, material);
      const mesh = new Mesh(new BoxGeometry(size.x, size.y, size.z), material);
      mesh.position.set(centre.x, centre.y, centre.z);
      model.add(mesh);
    }
    return model;
  }
  return undefined;
}
