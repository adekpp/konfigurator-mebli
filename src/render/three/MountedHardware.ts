import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { SceneModel } from '@/render/scene/buildSceneModel';
import type { SceneMountedCam, SceneMountedHinge, SceneMountedRunner } from '@/render/scene/mountedHardware';

type Point = readonly [number, number, number];

interface HingedParts {
  readonly cup: Group;
  readonly arm: Mesh;
  readonly closed: Vector3;
  readonly pivot: Vector3;
  readonly socket: Vector3;
}

interface RunnerParts {
  readonly intermediate: Group;
  readonly moving: Group;
}

/** Wspólne geometrie, z osobnymi pozycjami części stałych i ruchomych w milimetrach. */
export class MountedHardware {
  readonly group = new Group();
  private readonly cube = new BoxGeometry(1, 1, 1);
  private readonly cylinder = new CylinderGeometry(0.5, 0.5, 1, 16);
  private readonly satin = new MeshStandardMaterial({ color: '#95a3aa', roughness: 0.41, metalness: 0.68 });
  private readonly bright = new MeshStandardMaterial({ color: '#bcc8cd', roughness: 0.28, metalness: 0.73 });
  private readonly dark = new MeshStandardMaterial({ color: '#444f56', roughness: 0.43, metalness: 0.57 });
  private readonly hinges = new Map<string, HingedParts[]>();
  private readonly runners = new Map<string, RunnerParts[]>();
  private readonly up = new Vector3(0, 1, 0);
  private readonly unitX = new Vector3(1, 0, 0);
  private readonly end = new Vector3();
  private readonly direction = new Vector3();

  constructor(scale: number) {
    this.group.name = 'mounted-hardware';
    this.group.scale.setScalar(scale);
  }

  update(model: SceneModel) {
    this.group.clear();
    this.hinges.clear();
    this.runners.clear();
    const pivots = new Map(model.leaves.map(({ id, hinge }) => [id, hinge]));
    for (const hinge of model.mountedHinges ?? []) this.addHinge(hinge, pivots.get(hinge.leafId));
    for (const runner of model.mountedRunners ?? []) this.addRunner(runner);
    for (const cam of model.mountedCams ?? []) this.addCam(cam);
  }

  setLeafOffset(leafId: string, angle: number) {
    for (const parts of this.hinges.get(leafId) ?? []) {
      parts.cup.position.copy(parts.closed).sub(parts.pivot).applyAxisAngle(this.up, angle).add(parts.pivot);
      parts.cup.rotation.y = angle;
      this.end.set(0, 0, -3).applyAxisAngle(this.up, angle).add(parts.cup.position);
      this.direction.subVectors(this.end, parts.socket);
      parts.arm.position.copy(parts.socket).lerp(this.end, 0.5);
      parts.arm.scale.x = this.direction.length();
      parts.arm.quaternion.setFromUnitVectors(this.unitX, this.direction.normalize());
    }
  }

  setDrawerOffset(drawerId: string, offset: number) {
    for (const { intermediate, moving } of this.runners.get(drawerId) ?? []) {
      intermediate.position.z = offset / 2;
      moving.position.z = offset;
    }
  }

  dispose() {
    this.group.clear();
    this.hinges.clear();
    this.runners.clear();
    this.cube.dispose();
    this.cylinder.dispose();
    this.satin.dispose();
    this.bright.dispose();
    this.dark.dispose();
  }

  private piece(group: Group, size: Point, at: Point, material: MeshStandardMaterial, round = false): Mesh {
    const piece = new Mesh(round ? this.cylinder : this.cube, material);
    piece.position.set(...at);
    piece.scale.set(...size);
    piece.raycast = () => undefined;
    group.add(piece);
    return piece;
  }

  private addHinge(hinge: SceneMountedHinge, axis: { x: number; z: number } | undefined) {
    const { id, leafId, inward, plate, plateScrews, cup, cupScrews, cupDiameter, finish } = hinge;
    const metal = finish === 'bright' ? this.bright : this.satin;
    const base = new Group();
    base.name = `${id}/plate`;
    base.position.set(plate.x, plate.y, plate.z);
    this.group.add(base);
    const screwSpan = Math.abs((plateScrews[0]?.y ?? plate.y) - (plateScrews[1]?.y ?? plate.y));
    this.piece(base, [2.4, screwSpan + 9, 15], [inward * 1.2, 0, 0], metal);
    this.piece(base, [5, 16, 39], [inward * 2.5, 0, 3], metal);
    for (const screw of plateScrews)
      this.piece(base, [5, 0.7, 5], [inward * 2.55, screw.y - plate.y, screw.z - plate.z], this.dark, true).rotation.z =
        Math.PI / 2;
    if (!axis) return;

    // Puszka jest schowana w płycie. Widoczne są kołnierz, skrzydełka oraz łby w przygotowanych punktach.
    const moving = new Group();
    moving.name = `${id}/cup`;
    this.group.add(moving);
    this.piece(moving, [cupDiameter, 2.4, cupDiameter], [0, 0, -1.2], metal, true).rotation.x = Math.PI / 2;
    this.piece(moving, [cupDiameter * 0.72, 0.6, cupDiameter * 0.72], [0, 0, -2.4], this.dark, true).rotation.x =
      Math.PI / 2;
    for (const screw of cupScrews) {
      const x = screw.x - cup.x;
      const y = screw.y - cup.y;
      this.piece(moving, [16, Math.abs(y) / 2 + 5, 2], [x, y * 0.83, -1], metal);
      this.piece(moving, [5, 0.5, 5], [x, y, -2], this.dark, true).rotation.x = Math.PI / 2;
    }
    // Kształt ramienia jest poglądowy. Końce zawsze pozostają połączone z prowadnikiem i puszką.
    const arm = this.piece(this.group, [1, 12, 8], [0, 0, 0], metal);
    arm.name = `${id}/arm`;
    const parts = this.hinges.get(leafId) ?? [];
    parts.push({
      cup: moving,
      arm,
      closed: new Vector3(cup.x, cup.y, cup.z),
      pivot: new Vector3(axis.x, cup.y, axis.z),
      socket: new Vector3(plate.x + inward * 6, plate.y, plate.z + 7),
    });
    this.hinges.set(leafId, parts);
    this.setLeafOffset(leafId, 0);
  }

  private addRunner({ box, drawerId, itemId, inward, underneath }: SceneMountedRunner) {
    const { centre, size } = box;
    const body = new Group();
    body.name = box.id;
    body.position.set(centre.x, centre.y, centre.z);
    const intermediate = new Group();
    intermediate.name = `${box.id}/intermediate`;
    const moving = new Group();
    moving.name = `${box.id}/moving`;
    this.group.add(body);
    body.add(intermediate, moving);
    const wall = Math.min(1.6, size.x / 6);
    const edgeX = (inward * (size.x - wall)) / -2;
    this.piece(body, [wall, size.y, size.z], [edgeX, 0, 0], this.satin);
    for (const side of [-1, 1])
      this.piece(body, [size.x, wall, size.z], [0, (side * (size.y - wall)) / 2, 0], this.bright);
    this.piece(intermediate, [wall * 1.4, size.y * 0.72, size.z * 0.9], [0, 0, 0], this.satin);
    this.piece(moving, [underneath ? size.x / 2 : wall, size.y * 0.46, size.z * 0.9], [-edgeX / 2, 0, 0], this.bright);
    const dynapro = itemId.startsWith('grass-dynapro-');
    const quadro = itemId.startsWith('hettich-quadro-v6-');
    if (dynapro || quadro || itemId.startsWith('blum-')) {
      const length = size.z * (dynapro ? 0.12 : quadro ? 0.26 : 0.16);
      const z = size.z * (dynapro ? 0.36 : quadro ? 0.17 : -0.31);
      this.piece(body, [size.x * 0.4, size.y * 0.42, length], [0, 0, z], this.dark).name = `${box.id}/damper`;
    }
    const parts = this.runners.get(drawerId) ?? [];
    parts.push({ intermediate, moving });
    this.runners.set(drawerId, parts);
  }

  private addCam({ id, centre, outward, diameter }: SceneMountedCam) {
    const rim = new Group();
    rim.name = id;
    rim.position.set(centre.x, centre.y, centre.z);
    rim.quaternion.setFromUnitVectors(this.up, this.direction.set(outward.x, outward.y, outward.z));
    this.group.add(rim);
    this.piece(rim, [diameter, 0.6, diameter], [0, 0.1, 0], this.satin, true);
    this.piece(rim, [diameter * 0.62, 0.15, 1.2], [0, 0.43, 0], this.dark);
    this.piece(rim, [1.2, 0.15, diameter * 0.4], [0, 0.43, 0], this.dark);
  }
}
