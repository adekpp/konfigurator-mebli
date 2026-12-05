import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Vector2,
} from 'three';
import type { HardwareItem } from '@/core/catalog/types';

type Profile = readonly (readonly [radius: number, height: number])[];

const TURN = Math.PI * 2;
const SIDES = 24;

function zinc() {
  return new MeshStandardMaterial({ color: '#b4bac2', roughness: 0.33, metalness: 0.68 });
}

function turned(profile: Profile, material: MeshStandardMaterial, arc = TURN, start = 0) {
  return new Mesh(
    new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      SIDES,
      start,
      arc,
    ),
    material,
  );
}

/** Zewnętrzny grzbiet gwintu jako ciągła spirala o trójkątnym przekroju. */
function thread(bottom: number, top: number, root: number, radius: number, pitch: number, mat: MeshStandardMaterial) {
  const vertices: number[] = [];
  const indices: number[] = [];
  const count = Math.ceil(((top - bottom) / pitch) * 12);
  for (let i = 0; i <= count; i++) {
    const height = bottom + ((top - bottom) * i) / count;
    const theta = ((height - bottom) / pitch) * TURN;
    const taper = Math.min(1, (height - bottom) / pitch + 0.1, (top - height) / pitch + 0.1);
    const crest = root + (radius - root) * taper;
    const x = Math.cos(theta);
    const z = Math.sin(theta);
    const width = pitch * 0.34;
    vertices.push(x * root, height - width, z * root, x * crest, height, z * crest, x * root, height + width, z * root);
    if (i < count) {
      const a = i * 3;
      indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new Mesh(geometry, mat);
}

function crossSlot(width: number, height: number) {
  const slot = new Group();
  const ink = new MeshStandardMaterial({ color: '#333a43', roughness: 0.8 });
  const bar = new BoxGeometry(width, 0.12, width * 0.22);
  for (const angle of [0, Math.PI / 2]) {
    const arm = new Mesh(bar, ink);
    arm.rotation.y = angle;
    arm.position.y = height;
    slot.add(arm);
  }
  return slot;
}

function confirmat(d: number, l: number): Group {
  const model = new Group();
  const steel = zinc();
  const r = d / 2;
  const head = r * 1.43;
  const root = r * 0.69;
  const depth = l * 0.1;
  const threadEnd = -l * 0.28;
  const socket = r * 0.65;
  const body = turned(
    [
      [0, -l],
      [root * 0.65, -l],
      [root, -l + d * 0.4],
      [root, threadEnd],
      [r, threadEnd + d * 0.18],
      [r, -depth],
      [head, -depth * 0.37],
      [head, -depth * 0.12],
      [head * 0.94, 0],
      [socket, 0],
      [socket, -depth * 0.5],
    ],
    steel,
  );
  // Ścianki gniazda łączą powierzchnię łba z sześciokątnym dnem.
  const points = body.geometry.getAttribute('position');
  const rows = body.geometry.parameters.points.length;
  for (let i = 0; i <= SIDES; i++) {
    const angle = (i / SIDES) * TURN;
    const local = (angle % (Math.PI / 3)) - Math.PI / 6;
    const radius = (socket * Math.cos(Math.PI / 6)) / Math.cos(local);
    for (const row of [rows - 2, rows - 1]) {
      const index = i * rows + row;
      points.setX(index, Math.sin(angle) * radius);
      points.setZ(index, Math.cos(angle) * radius);
    }
  }
  body.geometry.computeVertexNormals();
  model.add(
    body,
    thread(-l + d * 0.4, threadEnd, root * 0.98, r, d * 0.34, steel),
    turned(
      [
        [socket, -depth * 0.51],
        [0, -depth * 0.51],
      ],
      new MeshStandardMaterial({ color: '#3e434a', roughness: 0.78 }),
    ),
  );
  return model;
}

function camHousing(diameter: number, depth: number): Group {
  const model = new Group();
  const alloy = zinc();
  const r = diameter / 2;
  const cap = depth * 0.23;
  const wall = turned(
    [
      [r * 0.62, -cap],
      [r * 0.62, -depth * 0.82],
      [r * 0.84, -depth],
      [r, -depth * 0.86],
      [r, -cap],
    ],
    alloy,
    (TURN * 5) / 6,
    TURN / 12,
  );
  // Ścianki na końcach łuku pokazują grubość odlewu przy wejściu trzpienia.
  const points = wall.geometry.getAttribute('position');
  const rows = wall.geometry.parameters.points.length;
  const ends = new BufferGeometry();
  const vertices: number[] = [];
  const triangles: number[] = [];
  for (const offset of [0, SIDES * rows]) {
    for (let i = 0; i < rows; i++) {
      vertices.push(points.getX(offset + i), points.getY(offset + i), points.getZ(offset + i));
    }
  }
  for (let i = 1; i < rows - 1; i++) {
    triangles.push(0, i, i + 1, rows, rows + i + 1, rows + i);
  }
  ends.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  ends.setIndex(triangles);
  ends.computeVertexNormals();
  model.add(
    turned(
      [
        [0, -cap],
        [r, -cap],
        [r, -0.5],
        [r - 0.4, 0],
        [0, 0],
      ],
      alloy,
    ),
    wall,
    new Mesh(ends, alloy),
    crossSlot(diameter * 0.43, 0.01),
  );
  return model;
}

function camBolt({ b, pilotDia, threadLength, edgeDia }: Extract<HardwareItem, { kind: 'camBolt' }>): Group {
  const model = new Group();
  const steel = zinc();
  const root = pilotDia * 0.44;
  const shoulder = edgeDia * 0.44;
  const neck = edgeDia * 0.24;
  const grip = edgeDia * 0.32;
  const head = edgeDia * 0.4375;
  model.add(
    turned(
      [
        [0, -threadLength],
        [root * 0.58, -threadLength],
        [root, -threadLength * 0.88],
        [root, -0.35],
        [shoulder, -0.2],
        [shoulder, 1],
        [grip, 2.4],
        [grip, b * 0.7],
        [neck, b * 0.82],
        [neck, b - 3.5],
        [head, b - 3.5],
        [head, b - 0.65],
        [head * 0.85, b],
        [0, b],
      ],
      steel,
    ),
    thread(-threadLength * 0.91, -0.85, root * 0.98, pilotDia * 0.59, pilotDia * 0.32, steel),
    crossSlot(head * 1.35, b + 0.01),
  );
  return model;
}

function woodDowel({ d, l }: Extract<HardwareItem, { kind: 'woodDowel' }>): Group {
  const model = new Group();
  const radii = [1, 0.85, 0.85, 1];
  const teeth = 12;
  const segments = radii.length * teeth;
  const geometry = new BufferGeometry();
  const vertices: number[] = [];
  const indices: number[] = [];
  // Rowki biegną wzdłuż kołka. Dwa końce są zwężone, żeby łatwiej go wprowadzić.
  for (const [height, taper] of [
    [-l / 2, 0],
    [-l / 2, 0.76],
    [-l / 2 + d * 0.22, 1],
    [l / 2 - d * 0.22, 1],
    [l / 2, 0.76],
    [l / 2, 0],
  ] as const) {
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * TURN;
      const radius = (d / 2) * (radii[i % radii.length] ?? 1) * taper;
      vertices.push(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      const j = vertices.length / 3 - 1;
      if (j < segments) continue;
      const next = i === segments - 1 ? j - i : j + 1;
      indices.push(j, next, j - segments, next, next - segments, j - segments);
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  model.add(new Mesh(geometry, new MeshStandardMaterial({ color: '#cda272', roughness: 0.84 })));
  return model;
}

/** Własne modele poglądowe w mm. Oś Y wskazuje łeb, lico mimośrodu lub wystający koniec trzpienia. */
export function jointHardwareModel(item: HardwareItem): Group | undefined {
  switch (item.kind) {
    case 'fastener':
      return item.fastener === 'confirmat' ? confirmat(item.d, item.l) : undefined;
    case 'camHousing':
      return camHousing(item.boreDia, item.boreDepth);
    case 'camBolt':
      return camBolt(item);
    case 'woodDowel':
      return woodDowel(item);
    default:
      return undefined;
  }
}
