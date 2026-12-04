import { type BoxGeometry, type Group, type Mesh, type MeshStandardMaterial, OrthographicCamera, Vector3 } from 'three';
import type { SceneBox } from '@/render/scene/buildSceneModel';
import { MM_TO_METRES } from './FurnitureBuilder';

type Axis = 'x' | 'y' | 'z';
type Point = { x: number; y: number };

interface Surface {
  points: Vector3[];
  original: Vector3[];
  axis: Axis;
  fill: string;
  stroke: string;
  glazing: boolean;
  transparent: boolean;
}

export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Przecinamy wyłącznie pola widoczne w rzutowanej scenie. Kontur zostaje na rzeczywistej krawędzi siatki. */
function clip(points: Vector3[], axis: Axis, plane: number, sign: number) {
  const clipped: Vector3[] = [];
  let previous = points[points.length - 1];
  if (!previous) return clipped;
  for (const point of points) {
    const a = (previous[axis] - plane) * sign;
    const b = (point[axis] - plane) * sign;
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) clipped.push(previous.clone().lerp(point, a / (a - b)));
    if (b >= 0) clipped.push(point);
    previous = point;
  }
  return clipped;
}

/** Sortowanie BSP zapewnia prawidłowe przesłanianie długich płyt, także po rozłożeniu korpusu. */
async function paintSorted(
  surfaces: Surface[],
  direction: Vector3,
  paint: (surface: Surface) => void,
  yieldToUI: () => void | Promise<void>,
): Promise<void> {
  const pivot = surfaces[Math.floor(surfaces.length / 2)];
  const origin = pivot?.points[0];
  if (!pivot || !origin) return;
  await yieldToUI();
  const { axis } = pivot;
  const plane = origin[axis];
  const before: Surface[] = [],
    after: Surface[] = [],
    on: Surface[] = [];
  const low = direction[axis] > 0 ? before : after;
  const high = direction[axis] > 0 ? after : before;
  for (const surface of surfaces) {
    const coords = surface.points.map((point) => point[axis]);
    const below = Math.min(...coords) < plane - 1e-7;
    const above = Math.max(...coords) > plane + 1e-7;
    if (below && above) {
      low.push({ ...surface, points: clip(surface.points, axis, plane, -1) });
      high.push({ ...surface, points: clip(surface.points, axis, plane, 1) });
    } else if (below) low.push(surface);
    else if (above) high.push(surface);
    else on.push(surface);
  }
  await paintSorted(before, direction, paint, yieldToUI);
  for (const surface of on) paint(surface);
  await paintSorted(after, direction, paint, yieldToUI);
}

function tint(rgb: number, light: number) {
  return `rgb(${Math.round((rgb >> 16) * light)},${Math.round(((rgb >> 8) & 255) * light)},${Math.round((rgb & 255) * light)})`;
}

function path(ctx: CanvasRenderingContext2D, points: Vector3[], project: (p: Vector3) => Point) {
  ctx.beginPath();
  points.forEach((point, index) => {
    const { x, y } = project(point);
    if (!index) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

/** Papierowa projekcja odczytuje indeksy, wierzchołki i materiały tych samych Mesh, które trafiają do WebGL. */
export async function drawAssemblyView(
  ctx: CanvasRenderingContext2D,
  group: Group,
  boxes: readonly SceneBox[],
  rect: Frame,
  direction: Vector3,
  up: Vector3,
  marked: ReadonlySet<string>,
  cover: boolean,
  yieldToUI: () => void | Promise<void>,
  focus?: readonly { x: number; y: number; z: number }[],
) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 1000);
  camera.up.copy(up);
  camera.position.copy(direction).multiplyScalar(100);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  group.updateMatrixWorld(true);
  const surfaces: Surface[] = [];
  const boxByKey = new Map(boxes.map((box) => [box.partKey, box]));
  let xMin = Infinity,
    xMax = -Infinity,
    yMin = Infinity,
    yMax = -Infinity;
  for (const child of group.children) {
    await yieldToUI();
    const mesh = child as Mesh<BoxGeometry, MeshStandardMaterial[]>;
    const box = boxByKey.get(mesh.userData.partKey);
    if (!box) continue;
    const vertices = mesh.geometry.getAttribute('position');
    const indices = mesh.geometry.getIndex();
    if (!indices) continue;
    for (const side of mesh.geometry.groups) {
      // Każda ściana BoxGeometry ma dwa trójkąty o wspólnej przekątnej.
      const points = [0, 1, 4, 2].map((i) =>
        new Vector3().fromBufferAttribute(vertices, indices.getX(side.start + i)).applyMatrix4(mesh.matrixWorld),
      );
      const [a, b, c] = points;
      if (!a || !b || !c) continue;
      const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (normal.dot(direction) < 1e-7) continue;
      const axis: Axis = Math.abs(normal.x) > 0.5 ? 'x' : Math.abs(normal.y) > 0.5 ? 'y' : 'z';
      const index = side.materialIndex ?? 0;
      const band = box.surfaces[index] === 'band';
      const glazing = index >= 4 && (box.surfaces[index] === 'glass' || box.surfaces[index] === 'mirror');
      const active = marked.has(box.partKey);
      const color = cover
        ? (mesh.material[index]?.color.getHex() ?? 0xdcdad4)
        : active
          ? band
            ? 0x529e91
            : 0x96d0be
          : band
            ? 0xc3cbc7
            : 0xe7ebe8;
      const illumination = 0.9 + 0.09 * normal.dot(up) - 0.035 * normal.x;
      surfaces.push({
        axis,
        points,
        original: points,
        fill: tint(color, illumination),
        stroke: active ? '#234f47' : cover ? '#525c57' : '#808d86',
        glazing,
        transparent: glazing && box.surfaces[index] === 'glass',
      });
      for (const p of points) {
        const view = p.clone().applyMatrix4(camera.matrixWorldInverse);
        xMin = Math.min(xMin, view.x);
        xMax = Math.max(xMax, view.x);
        yMin = Math.min(yMin, view.y);
        yMax = Math.max(yMax, view.y);
      }
    }
  }
  if (!surfaces.length) throw new RangeError('Brak widocznej geometrii do ilustracji montażowej.');
  if (focus?.length) {
    const points = focus.map((p) =>
      new Vector3(p.x, p.y, p.z).multiplyScalar(MM_TO_METRES).applyMatrix4(camera.matrixWorldInverse),
    );
    xMin = Math.min(...points.map((p) => p.x)) - 0.35;
    xMax = Math.max(...points.map((p) => p.x)) + 0.35;
    yMin = Math.min(...points.map((p) => p.y)) - 0.28;
    yMax = Math.max(...points.map((p) => p.y)) + 0.28;
  }
  const scale = Math.min(rect.w / Math.max(0.001, xMax - xMin), rect.h / Math.max(0.001, yMax - yMin)) * 0.89;
  function project(p: Vector3): Point {
    const view = p.clone().applyMatrix4(camera.matrixWorldInverse);
    return {
      x: rect.x + rect.w / 2 + (view.x - (xMin + xMax) / 2) * scale,
      y: rect.y + rect.h / 2 - (view.y - (yMin + yMax) / 2) * scale,
    };
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.lineWidth = Math.max(1.6, Math.min(3, rect.h / 410));
  ctx.lineJoin = 'round';
  await paintSorted(
    surfaces,
    direction,
    (surface) => {
      const clipped = surface.points !== surface.original;
      if (clipped) {
        ctx.save();
        path(ctx, surface.points, project);
        ctx.clip();
      }
      path(ctx, surface.original, project);
      ctx.fillStyle = surface.fill;
      if (surface.transparent) ctx.globalAlpha = 0.56;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = surface.stroke;
      ctx.stroke();
      if (surface.glazing) {
        const [a, b, , d] = surface.original;
        if (a && b && d) {
          const point = (u: number, v: number) => project(a.clone().lerp(b, u).addScaledVector(d.clone().sub(a), v));
          ctx.beginPath();
          for (const [u, v, length] of [
            [0.38, 0.42, 0.12],
            [0.44, 0.42, 0.2],
          ] as const) {
            const start = point(u, v),
              end = point(u + length, v + length);
            ctx.moveTo(start.x, start.y);
            ctx.lineTo(end.x, end.y);
          }
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }
      if (clipped) ctx.restore();
    },
    yieldToUI,
  );
  ctx.restore();
  return (point: { x: number; y: number; z: number }) =>
    project(new Vector3(point.x, point.y, point.z).multiplyScalar(MM_TO_METRES));
}
