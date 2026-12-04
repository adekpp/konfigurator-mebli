/**
 * Rama lokalna formatki i jej położenie w świecie (ADR 0003).
 *
 * Rama (prawoskrętna): x od 0 do L wzdłuż słojów, y od 0 do W, z od 0 do T.
 * Lico A przy z = T, lico B przy z = 0. Krawędzie: D1 (y = 0) i D2 (y = W) wzdłuż długości,
 * S1 (x = 0) i S2 (x = L) wzdłuż szerokości. Narożnik 0 = S1 ∩ D1 na licu A, czyli punkt (0, 0, T).
 * Obróbki (otwory, rowki) są zapisywane w tej ramie.
 */
import { type Axis6, dirOf, type SignedAxis } from './axis6';
import { add, type Box3, boxFromCorners, dot, scale, sub, type Vec3 } from './vec';

export type PanelEdge = 'D1' | 'D2' | 'S1' | 'S2';
export type PanelFace = 'A' | 'B' | PanelEdge;

export const PANEL_FACES: readonly PanelFace[] = ['A', 'B', 'D1', 'D2', 'S1', 'S2'];
export const PANEL_EDGES: readonly PanelEdge[] = ['D1', 'D2', 'S1', 'S2'];

/** Wymiary formatki w mm: L — długość wzdłuż słojów, W — szerokość, T — grubość (rzeczywista). */
export interface PanelSize {
  readonly l: number;
  readonly w: number;
  readonly t: number;
}

/** Położenie: punkt świata odpowiadający lokalnemu (0, 0, 0) i orientacja osi. */
export interface PanelPlacement {
  readonly origin: Vec3;
  readonly axes: Axis6;
}

/** Narożnik 0 (S1 ∩ D1 na licu A) we współrzędnych lokalnych. */
export function referenceCorner(size: PanelSize): Vec3 {
  return { x: 0, y: 0, z: size.t };
}

export function toWorld(p: PanelPlacement, local: Vec3): Vec3 {
  const { u, v, n } = p.axes;
  return add(p.origin, add(scale(dirOf(u), local.x), add(scale(dirOf(v), local.y), scale(dirOf(n), local.z))));
}

export function toLocal(p: PanelPlacement, world: Vec3): Vec3 {
  const d = sub(world, p.origin);
  return { x: dot(d, dirOf(p.axes.u)), y: dot(d, dirOf(p.axes.v)), z: dot(d, dirOf(p.axes.n)) };
}

/** Kierunek (w świecie) wektora zapisanego w ramie lokalnej. */
export function directionToWorld(axes: Axis6, local: Vec3): Vec3 {
  return add(scale(dirOf(axes.u), local.x), add(scale(dirOf(axes.v), local.y), scale(dirOf(axes.n), local.z)));
}

/** Prostopadłościan zajmowany przez formatkę w świecie. */
export function panelWorldBox(p: PanelPlacement, size: PanelSize): Box3 {
  return boxFromCorners(toWorld(p, { x: 0, y: 0, z: 0 }), toWorld(p, { x: size.l, y: size.w, z: size.t }));
}

/**
 * Położenie, przy którym formatka o orientacji `axes` zajmuje prostopadłościan zaczynający się w `worldMin`.
 * Wygodne w silniku: najpierw liczymy, gdzie formatka ma leżeć, potem dobieramy orientację z tabeli ról.
 */
export function placementFromBoxMin(axes: Axis6, size: PanelSize, worldMin: Vec3): PanelPlacement {
  const atZero = panelWorldBox({ origin: { x: 0, y: 0, z: 0 }, axes }, size);
  return { origin: sub(worldMin, atZero.min), axes };
}

/** Normalna zewnętrzna ściany w ramie lokalnej. */
export function faceNormalLocal(face: PanelFace): Vec3 {
  switch (face) {
    case 'A':
      return { x: 0, y: 0, z: 1 };
    case 'B':
      return { x: 0, y: 0, z: -1 };
    case 'D1':
      return { x: 0, y: -1, z: 0 };
    case 'D2':
      return { x: 0, y: 1, z: 0 };
    case 'S1':
      return { x: -1, y: 0, z: 0 };
    case 'S2':
      return { x: 1, y: 0, z: 0 };
  }
}

/** Normalna zewnętrzna ściany w świecie. */
export function faceNormalWorld(axes: Axis6, face: PanelFace): Vec3 {
  return directionToWorld(axes, faceNormalLocal(face));
}

/** Ściana formatki zwrócona w danym kierunku świata (np. która krawędź jest z przodu: `'+z'`). */
export function faceTowards(axes: Axis6, worldDir: SignedAxis): PanelFace {
  const target = dirOf(worldDir);
  for (const face of PANEL_FACES) {
    if (dot(faceNormalWorld(axes, face), target) > 0.5) return face;
  }
  // Nieosiągalne dla poprawnej orientacji: sześć ścian pokrywa sześć kierunków świata.
  throw new Error(`faceTowards: brak ściany zwróconej w kierunku ${worldDir}`);
}
