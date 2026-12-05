import {
  BoxGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { dirOf } from '@/core/geometry/axis6';
import type { Vec3 } from '@/core/geometry/vec';
import type { SceneBox, SceneModel, Surface } from '@/render/scene/buildSceneModel';
import { mirrorEnvironment } from './mirrorEnvironment';

export const MM_TO_METRES = 0.001;

const palette: Record<Surface, { readonly color: string; readonly roughness: number; readonly metalness?: number }> = {
  laminate: { color: '#ebe8de', roughness: 0.65 },
  wood: { color: '#bc986d', roughness: 0.7 },
  back: { color: '#cac6bb', roughness: 0.85 },
  raw: { color: '#b49776', roughness: 0.9 },
  band: { color: '#e7e2d7', roughness: 0.57 },
  metal: { color: '#b6bec2', roughness: 0.3, metalness: 0.85 },
  mirror: { color: '#edf4f5', roughness: 0.065, metalness: 0.93 },
  mirrorBack: { color: '#8b9090', roughness: 0.8 },
  glass: { color: '#b6d9d4', roughness: 0.15 },
};

interface MeshEntry {
  box: SceneBox;
  readonly mesh: Mesh<BoxGeometry, MeshStandardMaterial[]>;
  readonly outline: LineSegments<EdgesGeometry, LineBasicMaterial>;
}

function sameVector(left: Vec3, right: Vec3): boolean {
  return left.x === right.x && left.y === right.y && left.z === right.z;
}

/** Jeden zestaw zasobów GPU dla sceny, z aktualizacją obiektów według kluczy formatek. */
export class FurnitureBuilder {
  readonly group = new Group();
  private readonly cube = new BoxGeometry(1, 1, 1);
  private readonly edges = new EdgesGeometry(this.cube);
  private readonly hoverLine = new LineBasicMaterial({
    color: '#626660',
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly selectionLine = new LineBasicMaterial({
    color: '#176a63',
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly diagnosticLine = new LineBasicMaterial({
    color: '#9a5522',
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly materials = new Map<string, MeshStandardMaterial>();
  private reflection: ReturnType<typeof mirrorEnvironment> | undefined;
  private readonly entries = new Map<string, MeshEntry>();
  private readonly byLeaf = new Map<string, MeshEntry[]>();
  private readonly byDrawer = new Map<string, MeshEntry[]>();
  private readonly hingeAxes = new Map<string, { x: number; z: number }>();
  private readonly up = new Vector3(0, 1, 0);
  private readonly matrix = new Matrix4();
  private hoveredKey: string | null = null;
  private selectedKey: string | null = null;
  private highlightedKeys = new Set<string>();

  update(model: SceneModel): void {
    const remaining = new Set(this.entries.keys());
    this.byLeaf.clear();
    this.byDrawer.clear();
    this.hingeAxes.clear();
    for (const leaf of model.leaves) if (leaf.hinge) this.hingeAxes.set(leaf.id, leaf.hinge);
    for (const box of [...model.panels, ...model.profiles, ...(model.fittings ?? [])]) {
      let entry = this.entries.get(box.id);
      if (entry) {
        this.updateMesh(entry, box);
      } else {
        const mesh = new Mesh(this.cube, this.materialsFor(box));
        mesh.userData = { partKey: box.partKey, leafId: box.leafId, drawerId: box.drawerId, boxId: box.id };
        this.place(mesh, box);
        const outline = new LineSegments(this.edges, this.hoverLine);
        outline.visible = false;
        outline.scale.setScalar(1.002);
        outline.raycast = () => undefined;
        mesh.add(outline);
        this.group.add(mesh);
        entry = { box, mesh, outline };
        this.entries.set(box.id, entry);
        this.highlightEntry(entry);
      }

      if (box.leafId !== undefined) {
        const parts = this.byLeaf.get(box.leafId);
        if (parts) parts.push(entry);
        else this.byLeaf.set(box.leafId, [entry]);
      }
      if (box.drawerId !== undefined) {
        const parts = this.byDrawer.get(box.drawerId);
        if (parts) parts.push(entry);
        else this.byDrawer.set(box.drawerId, [entry]);
      }
      remaining.delete(box.id);
    }

    for (const id of remaining) {
      const entry = this.entries.get(id);
      if (entry) this.group.remove(entry.mesh);
      this.entries.delete(id);
    }
  }

  setDrawerOffset(drawerId: string, offset: number): void {
    for (const { mesh, box } of this.byDrawer.get(drawerId) ?? []) {
      mesh.position.z = (box.centre.z + offset) * MM_TO_METRES;
    }
  }

  setLeafOffset(leafId: string, offset: number): void {
    const axis = this.hingeAxes.get(leafId);
    for (const entry of this.byLeaf.get(leafId) ?? []) {
      if (axis) {
        this.place(entry.mesh, entry.box);
        const r = (offset * Math.PI) / 180;
        const dx = entry.box.centre.x - axis.x,
          dz = entry.box.centre.z - axis.z;
        entry.mesh.position.x = (axis.x + Math.cos(r) * dx + Math.sin(r) * dz) * MM_TO_METRES;
        entry.mesh.position.z = (axis.z - Math.sin(r) * dx + Math.cos(r) * dz) * MM_TO_METRES;
        entry.mesh.rotateOnWorldAxis(this.up, r);
      } else entry.mesh.position.x = (entry.box.centre.x + offset) * MM_TO_METRES;
    }
  }

  highlight(hoveredKey: string | null, selectedKey: string | null, highlightedKeys: readonly string[] = []): void {
    this.hoveredKey = hoveredKey;
    this.selectedKey = selectedKey;
    this.highlightedKeys = new Set(highlightedKeys);
    for (const entry of this.entries.values()) this.highlightEntry(entry);
  }

  dispose(): void {
    this.group.clear();
    this.entries.clear();
    this.byLeaf.clear();
    this.byDrawer.clear();
    this.cube.dispose();
    this.edges.dispose();
    this.hoverLine.dispose();
    this.selectionLine.dispose();
    this.diagnosticLine.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear();
    this.reflection?.environment.dispose();
    this.reflection?.finish.dispose();
  }

  private updateMesh(entry: MeshEntry, box: SceneBox): void {
    const old = entry.box;
    if (
      !sameVector(old.centre, box.centre) ||
      !sameVector(old.size, box.size) ||
      old.axes.u !== box.axes.u ||
      old.axes.v !== box.axes.v ||
      old.axes.n !== box.axes.n ||
      old.tiltX !== box.tiltX
    ) {
      this.place(entry.mesh, box);
    }
    if (old.faceColor !== box.faceColor || old.surfaces.some((surface, index) => box.surfaces[index] !== surface)) {
      entry.mesh.material = this.materialsFor(box);
    }
    if (old.partKey !== box.partKey || old.leafId !== box.leafId || old.drawerId !== box.drawerId) {
      entry.mesh.userData = { partKey: box.partKey, leafId: box.leafId, drawerId: box.drawerId, boxId: box.id };
    }
    entry.box = box;
    if (old.partKey !== box.partKey) this.highlightEntry(entry);
  }

  private highlightEntry({ box, outline }: MeshEntry): void {
    const selected = box.partKey === this.selectedKey;
    const highlighted = this.highlightedKeys.has(box.partKey);
    outline.visible = highlighted || selected || box.partKey === this.hoveredKey;
    outline.material = highlighted ? this.diagnosticLine : selected ? this.selectionLine : this.hoverLine;
    outline.renderOrder = highlighted ? 3 : selected ? 2 : 1;
  }

  private place(mesh: Mesh, box: SceneBox): void {
    const { centre, axes, size } = box;
    const basis = [dirOf(axes.u), dirOf(axes.v), dirOf(axes.n)] as const;
    this.matrix.makeBasis(
      new Vector3(basis[0].x, basis[0].y, basis[0].z),
      new Vector3(basis[1].x, basis[1].y, basis[1].z),
      new Vector3(basis[2].x, basis[2].y, basis[2].z),
    );
    mesh.quaternion.setFromRotationMatrix(this.matrix);
    if (box.tiltX) mesh.rotateX(box.tiltX);
    mesh.position.set(centre.x * MM_TO_METRES, centre.y * MM_TO_METRES, centre.z * MM_TO_METRES);
    mesh.scale.set(size.x * MM_TO_METRES, size.y * MM_TO_METRES, size.z * MM_TO_METRES);
  }

  private materialsFor(box: SceneBox): MeshStandardMaterial[] {
    return box.surfaces.map((surface, index) => {
      const color = index >= 4 ? box.faceColor : undefined;
      const key =
        surface === 'glass' && index < 4 ? 'glassEdge' : color === undefined ? surface : `${surface}:${color}`;
      const existing = this.materials.get(key);
      if (existing) return existing;
      const material = new MeshStandardMaterial(
        color === undefined ? palette[surface] : { ...palette[surface], color },
      );
      if (surface === 'glass') {
        material.transparent = true;
        material.opacity = index >= 4 ? 0.23 : 0.7;
        material.depthWrite = false;
      }
      if (surface === 'mirror') {
        this.reflection ??= mirrorEnvironment();
        material.envMap = this.reflection.environment;
        material.map = this.reflection.finish;
      }
      this.materials.set(key, material);
      return material;
    });
  }
}
