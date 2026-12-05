import { hardwareModelFamily } from '@/catalog/hardwareModelFamily';
import type { Board, Catalog } from '@/core/catalog/types';
import { accessoryShape } from '@/core/engine/layout/accessoryShape';
import { drawerRunnerBounds } from '@/core/engine/layout/drawerRunnerBounds';
import type { BuildResult, Panel, PartKey } from '@/core/engine/types';
import { type Axis6, IDENTITY_AXES } from '@/core/geometry/axis6';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import { type Box3, boxSize, type Vec3 } from '@/core/geometry/vec';
import { moduleConnections } from '@/core/outputs/moduleConnections';
import { type BoardFinish, boardAppearance } from './boardAppearance';
import { frameBox } from './frameBox';
import {
  mountedCams,
  mountedHinges,
  type SceneMountedCam,
  type SceneMountedHinge,
  type SceneMountedRunner,
} from './mountedHardware';
import { rayPull } from './rayPull';

export type Surface = 'laminate' | 'wood' | 'back' | 'raw' | 'band' | 'metal' | 'mirror' | 'mirrorBack' | 'glass';

export interface SceneBox {
  readonly id: string;
  readonly partKey: PartKey;
  readonly leafId?: string;
  readonly drawerId?: string;
  readonly tiltX?: number;
  readonly centre: Vec3;
  /** Przybliżony odcień dekoru na licach formatki. */
  readonly faceColor?: string;
  readonly faceFinish?: BoardFinish;
  readonly boardKind?: Board['kind'];
  readonly bandColors?: readonly (string | undefined)[];
  /** Odsunięcie lokalnych boków pryzmatu od początku formatki, do ciągłego nakładania tekstury. */
  readonly textureOffset?: Vec3;
  readonly size: Vec3;
  readonly axes: Axis6;
  /** Kolejność ścian BoxGeometry: +x, −x, +y, −y, +z, −z w lokalnej ramie formatki. */
  readonly surfaces: readonly [Surface, Surface, Surface, Surface, Surface, Surface];
}

export interface SceneLeaf {
  readonly id: string;
  readonly frontId: string;
  readonly partKey?: PartKey;
  readonly index: number;
  readonly channel: number;
  readonly x0: number;
  readonly x1: number;
  readonly start: number;
  readonly end: number;
  /** Oś przy krawędzi i znak kąta podglądu drzwi uchylnych. */
  readonly hinge?: { x: number; z: number; angle: number };
}

export interface SceneModel {
  readonly panels: readonly SceneBox[];
  readonly profiles: readonly SceneBox[];
  readonly fittings?: readonly SceneBox[];
  readonly mountedHinges?: readonly SceneMountedHinge[];
  readonly mountedRunners?: readonly SceneMountedRunner[];
  readonly mountedCams?: readonly SceneMountedCam[];
  readonly leaves: readonly SceneLeaf[];
  readonly drawers?: readonly SceneDrawer[];
  readonly bounds?: Box3;
}

export interface SceneDrawer {
  readonly id: string;
  readonly travel: number;
  readonly behindDoors: boolean;
  readonly frontWhenOpen: number;
}

export type SceneCatalog = Pick<Catalog, 'board'> & Partial<Pick<Catalog, 'data' | 'edgeBand' | 'item'>>;

const metalSurfaces = ['metal', 'metal', 'metal', 'metal', 'metal', 'metal'] as const;

function profile(key: string, centre: Vec3, size: Vec3, leafId?: string): SceneBox {
  return {
    id: key,
    partKey: key,
    centre,
    size,
    axes: IDENTITY_AXES,
    ...(leafId === undefined ? {} : { leafId }),
    surfaces: metalSurfaces,
  };
}

function panelBox(panel: Panel, catalog?: SceneCatalog, leafId?: string): SceneBox {
  const { key, l, w, t, placement, edges, boardId } = panel;
  const board = catalog?.board(boardId);
  const appearance = board && boardAppearance(board);
  const laminate = panel.role === 'back' ? 'back' : appearance?.finish === 'oak' ? 'wood' : 'laminate';
  const edgeIds = [edges.S2, edges.S1, edges.D2, edges.D1] as const;
  const bandColors = edgeIds.map((id) => {
    const band = id && catalog?.edgeBand?.(id);
    if (!band) return undefined;
    const reference = band.decorCode
      ? catalog?.data?.boards.find(({ decorCode }) => decorCode === band.decorCode)
      : band.decor === board?.decor
        ? board
        : undefined;
    return reference ? boardAppearance(reference).color : '#f0eee7';
  });
  return {
    id: key,
    partKey: key,
    ...(appearance && { faceColor: appearance.color, faceFinish: appearance.finish }),
    ...(board && { boardKind: board.kind }),
    ...(bandColors.some(Boolean) && { bandColors }),
    ...(leafId === undefined ? {} : { leafId }),
    centre: toWorld(placement, { x: l / 2, y: w / 2, z: t / 2 }),
    size: { x: l, y: w, z: t },
    axes: placement.axes,
    surfaces: [
      edges.S2 ? 'band' : 'raw',
      edges.S1 ? 'band' : 'raw',
      edges.D2 ? 'band' : 'raw',
      edges.D1 ? 'band' : 'raw',
      laminate,
      laminate,
    ],
  };
}

/** Trzy pryzmaty zachowują prześwit we wpuście i wspólny identyfikator jednej fizycznej formatki. */
function panelSolids(panel: Panel, box: SceneBox): readonly SceneBox[] {
  const groove = panel.grooves?.[0];
  if (!groove) return [box];
  const y = panel.w - groove.inset - groove.width;
  const lower = panel.grooves?.find((g) => g.face === 'B')?.depth ?? 0;
  const upper = panel.t - (panel.grooves?.find((g) => g.face === 'A')?.depth ?? 0);
  return [
    [0, y, 0, panel.t],
    [y, y + groove.width, lower, upper],
    [y + groove.width, panel.w, 0, panel.t],
  ].map(([y0 = 0, y1 = 0, z0 = 0, z1 = 0], i) => ({
    ...box,
    id: i === 0 ? box.id : `${box.id}/groove:${i}`,
    size: { x: panel.l, y: y1 - y0, z: z1 - z0 },
    textureOffset: { x: 0, y: y0, z: z0 },
    centre: toWorld(panel.placement, { x: panel.l / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }),
    surfaces: [
      box.surfaces[0],
      box.surfaces[1],
      i === 2 ? box.surfaces[2] : 'raw',
      i === 0 ? box.surfaces[3] : 'raw',
      z1 < panel.t ? 'raw' : box.surfaces[4],
      z0 > 0 ? 'raw' : box.surfaces[5],
    ],
  }));
}

/** Reprezentacja w milimetrach, bez zależności od renderera lub przeglądarki. */
export function buildSceneModel(
  result: Pick<BuildResult, 'panels' | 'sliding'> & Partial<Pick<BuildResult, 'interiors' | 'hardware'>>,
  catalog?: SceneCatalog,
  openAccessory?: string,
): SceneModel {
  const leafByPanel = new Map<PartKey, string>();
  const panelByKey = new Map(result.panels.map((panel) => [panel.key, panel]));
  const leaves: SceneLeaf[] = [];
  const profiles: SceneBox[] = [];
  let parking: Readonly<Record<string, number>> = {};
  const glazing: SceneBox[] = [];
  const moving = new Map<string, number>();
  const drawerByPart = new Map<PartKey, string>();
  const fixedRunners = new Set<string>();
  const drawers: SceneDrawer[] = [];
  const mountedRunners: SceneMountedRunner[] = [];

  for (const interior of result.interiors ?? []) {
    for (const [index, leaf] of (interior.hinged ?? []).entries()) {
      const { min, max } = leaf.bounds;
      const left = leaf.side === 'L';
      leafByPanel.set(leaf.key, leaf.key);
      if (leaf.pullBounds) {
        const { min: a, max: b } = leaf.pullBounds;
        const x = (a.x + b.x) / 2;
        const y = (a.y + b.y) / 2;
        const handle = leaf.pullId && catalog?.item?.(leaf.pullId);
        const shapes =
          handle && handle.kind === 'frontPull' && hardwareModelFamily(handle) === 'pull'
            ? rayPull(handle)
            : [{ centre: { x: 0, y: 0, z: (b.z - a.z) / 2 }, size: boxSize(leaf.pullBounds), color: '#242422' }];
        for (const [i, shape] of shapes.entries()) {
          profiles.push({
            ...profile(
              `${leaf.key}/pull:${i}`,
              { x: x + shape.centre.x, y: y + shape.centre.y, z: a.z + shape.centre.z },
              shape.size,
              leaf.key,
            ),
            partKey: leaf.key,
            faceColor: shape.color,
          });
        }
      }
      leaves.push({
        id: leaf.key,
        frontId: leaf.frontId,
        partKey: leaf.key,
        index,
        channel: 0,
        x0: min.x,
        x1: max.x,
        start: min.x,
        end: max.x,
        hinge: { x: left ? min.x : max.x, z: max.z, angle: (left ? -1 : 1) * leaf.angle },
      });
    }
    for (const a of interior.accessories ?? []) {
      const open = a.key === openAccessory;
      if (open) parking = a.parking;
      for (const [index, bar] of accessoryShape(a, open).entries())
        profiles.push({
          ...bar,
          id: `${a.key}/${index}`,
          partKey: a.key,
          axes: IDENTITY_AXES,
          surfaces: metalSurfaces,
        });
    }
    for (const leg of interior.legs ?? []) {
      const { x, y, z } = leg.centre;
      const piece = (suffix: string, cy: number, sx: number, sy: number, sz: number, cz = z) =>
        profiles.push({
          ...profile(`${leg.key}/${suffix}`, { x, y: cy, z: cz }, { x: sx, y: sy, z: sz }),
          partKey: leg.key,
        });
      // Poziome paski odtwarzają koło w obwiedni nogi, również w wektorowej instrukcji 3D.
      const round = (suffix: string, cy: number, d: number, h: number) => {
        const pitch = d / 7;
        for (let i = 0; i < 7; i++) {
          const offset = (i - 3) * pitch;
          piece(suffix + i, cy, 2 * Math.sqrt((d * d) / 4 - offset * offset), h, pitch, z + offset);
        }
      };
      if (leg.section === 'round') {
        round('rura', y + leg.height / 2, leg.shaftSize, leg.height - 4);
        round('stopa', y + 1, leg.plateSize, 2);
        round('plytka', y + leg.height - 1, leg.plateSize, 2);
      } else {
        piece('plytka', y + leg.height - 1.5, leg.plateSize, 3, leg.plateSize);
        piece('trzon', y + leg.height - 46, leg.shaftSize, 86, leg.shaftSize);
        piece('gwint', y + (leg.height - 90) / 2, 12, leg.height - 90, 12);
        round('stopa', y + 2, leg.shaftSize, 4);
      }
    }
    for (const drawer of interior.drawers) {
      const runner = catalog?.item?.(drawer.runnerItemId);
      const addRunner = (box: SceneBox) => {
        fixedRunners.add(box.id);
        profiles.push(box);
        if (runner?.kind === 'drawerRunnerPair')
          mountedRunners.push({
            box,
            itemId: runner.id,
            drawerId: drawer.id,
            inward: box.partKey === drawer.left ? 1 : -1,
            underneath: drawer.metal !== undefined || drawer.undermount !== undefined,
          });
      };
      const facade = drawer.facade;
      const frontPanel = panelByKey.get(drawer.front);
      const closedZ = facade
        ? facade.handleCentre.z + facade.projection
        : frontPanel
          ? panelWorldBox(frontPanel.placement, frontPanel).max.z
          : (drawer.metal?.profiles.find(({ role }) => role === 'front')?.bounds.max.z ?? 0);
      drawers.push({
        id: drawer.id,
        travel: drawer.nl,
        frontWhenOpen: closedZ + drawer.nl,
        behindDoors:
          !facade &&
          (Boolean(interior.hinged?.length) ||
            result.sliding.some(
              ({ tierId, side }) => side !== 'rear' && (tierId === interior.tierId || tierId === interior.unitId),
            )),
      });
      for (const key of [drawer.left, drawer.right, drawer.back, drawer.bottom, drawer.front]) {
        drawerByPart.set(key, drawer.id);
      }
      if (facade) {
        drawerByPart.set(facade.key, drawer.id);
        const { x, y, z } = facade.handleCentre;
        for (const [index, s] of facade.stabilizers.entries())
          profiles.push({
            ...profile(`${facade.key}/expando:${index}`, { x: s.x, y: s.y - 2, z: s.z - 18 }, { x: 48, y: 4, z: 36 }),
            partKey: facade.key,
          });
        const bar = (suffix: string, cx: number, cz: number, width: number, depth: number) =>
          profiles.push({
            ...profile(`${facade.key}/${suffix}`, { x: cx, y, z: cz }, { x: width, y: facade.width, z: depth }),
            partKey: facade.key,
          });
        bar('uchwyt', x, z + facade.projection - 3, facade.length, 6);
        for (const sign of [-1, 1])
          bar(
            `stopka${sign}`,
            x + (sign * facade.pitch) / 2,
            z + (facade.projection - 6) / 2,
            12,
            facade.projection - 6,
          );
        if (openAccessory === facade.key)
          for (const key of [drawer.left, drawer.right, drawer.back, drawer.bottom, drawer.front, facade.key])
            moving.set(key, drawer.nl);
      }
      if (drawer.metal) {
        for (const p of drawer.metal.profiles) {
          const { min, max } = p.bounds;
          const box = {
            ...profile(
              p.key,
              { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 },
              boxSize(p.bounds),
            ),
            partKey: p.parent,
          };
          if (p.role === 'runner') addRunner(box);
          else profiles.push(box);
        }
        continue;
      }
      for (const key of [drawer.left, drawer.right]) {
        const side = panelByKey.get(key);
        if (!side) continue;
        const box = drawerRunnerBounds(drawer, side);
        addRunner({
          ...profile(
            `${key}/runner`,
            { x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2, z: (box.min.z + box.max.z) / 2 },
            boxSize(box),
          ),
          partKey: key,
        });
      }
    }
  }

  for (const front of result.sliding) {
    const { opening, partPrefix, trackZone } = front;
    const rear = front.side === 'rear';
    front.leaves.forEach((leaf, index) => {
      const id = `${front.frontId}/${index + 1}`;
      const { fillingKey, channel, x0, x1, zCentre } = leaf;
      const firstPart = leaf.fillings[0]?.key ?? fillingKey;
      leaves.push({
        id,
        frontId: front.frontId,
        ...(firstPart === undefined ? {} : { partKey: firstPart }),
        index,
        channel,
        x0,
        x1,
        start: front.opening.x0,
        end: front.opening.x1,
      });
      if (leaf.profiles) {
        for (const filling of leaf.fillings) {
          if (filling.kind === 'board') leafByPanel.set(filling.key, id);
          else glazing.push(frameBox(filling.key, id, filling.bounds, filling.kind, rear));
        }
        for (const profile of leaf.profiles) profiles.push(frameBox(profile.key, id, profile.bounds, 'metal'));
        return;
      }
      const prefix = `${partPrefix}/SK${index + 1}`;
      if (front.bottomRail) {
        const y = front.leafY0 + (front.leafH - front.filling.h) / 4;
        profiles.push(
          profile(
            `${prefix}-KD`,
            { x: (leaf.x0 + leaf.x1) / 2, y, z: leaf.zCentre },
            { x: front.bottomRail.length, y: Math.max(4, 2 * (y - front.leafY0)), z: front.leafT + 2 },
            id,
          ),
        );
      }
      if (fillingKey === undefined) return;
      leafByPanel.set(fillingKey, id);
      const panel = panelByKey.get(fillingKey);
      if (!panel) return;
      const fillingBox = panelWorldBox(panel.placement, panel);
      // Graficzny obrys profili w obwiedni skrzydła, bez wymiarowania przekroju handlowego.
      for (const [side, from, to] of [
        [rear ? 'R' : 'L', x0, fillingBox.min.x],
        [rear ? 'L' : 'R', fillingBox.max.x, x1],
      ] as const) {
        if (to <= from) continue;
        profiles.push({
          id: `${prefix}-PRF:${side}`,
          partKey: `${prefix}-PRF:${side}`,
          leafId: id,
          centre: { x: (from + to) / 2, y: (front.leafY0 + front.leafY1) / 2, z: zCentre },
          size: { x: to - from, y: front.leafY1 - front.leafY0, z: panel.t },
          axes: IDENTITY_AXES,
          surfaces: metalSurfaces,
        });
      }
    });
    for (const track of front.tracks) {
      const top = track.position === 'top';
      const h = track.section?.height ?? (top ? 16 : 6);
      const depth = track.section?.depth ?? trackZone;
      const inset = (track.section?.frontOffset ?? 0) + depth / 2;
      profiles.push(
        profile(
          `${partPrefix}/${top ? 'TG' : 'TD'}`,
          {
            x: rear ? opening.x1 - track.length / 2 : opening.x0 + track.length / 2,
            y: top ? opening.y1 - h / 2 : opening.y0 + h / 2,
            z: rear ? opening.zRear + inset : opening.zFront - inset,
          },
          { x: track.length, y: h, z: depth },
        ),
      );
    }
  }
  for (const interior of result.interiors ?? []) {
    for (const rail of interior.rails)
      profiles.push(
        profile(
          rail.key,
          {
            x: (rail.from.x + rail.to.x) / 2,
            y: rail.from.y,
            z: rail.from.z,
          },
          { x: rail.to.x - rail.from.x, y: rail.height, z: rail.width },
        ),
      );
  }

  let bounds: Box3 | undefined;
  const panels = result.panels.flatMap((panel) => {
    const box = panelWorldBox(panel.placement, panel);
    bounds = bounds
      ? {
          min: {
            x: Math.min(bounds.min.x, box.min.x),
            y: Math.min(bounds.min.y, box.min.y),
            z: Math.min(bounds.min.z, box.min.z),
          },
          max: {
            x: Math.max(bounds.max.x, box.max.x),
            y: Math.max(bounds.max.y, box.max.y),
            z: Math.max(bounds.max.z, box.max.z),
          },
        }
      : box;
    return panelSolids(panel, panelBox(panel, catalog, leafByPanel.get(panel.key)));
  });
  if (bounds) {
    for (const layout of result.interiors ?? []) {
      for (const leg of layout.legs ?? [])
        bounds = { ...bounds, min: { ...bounds.min, y: Math.min(bounds.min.y, leg.centre.y) } };
      for (const drawer of layout.drawers)
        if (drawer.facade)
          bounds = {
            ...bounds,
            max: {
              ...bounds.max,
              z: Math.max(
                bounds.max.z,
                drawer.facade.handleCentre.z + drawer.facade.projection + (moving.get(drawer.facade.key) ?? 0),
              ),
            },
          };
    }
  }
  // Symbol łba na licu płyty. Przekrój symbolu służy wyłącznie czytelności podglądu.
  const fittings = moduleConnections(result.panels, result.hardware ?? []).flatMap(({ from, to }, i) =>
    [from, to].map(({ key, at, direction }) => {
      const size = { x: 9, y: 9, z: 9 };
      const axis = direction.x === 0 ? 'y' : 'x';
      size[axis] = 1;
      const centre = { ...at, [axis]: at[axis] + direction[axis] / 2 };
      return { ...profile(`${key}/vhs:${i}`, centre, size), partKey: key };
    }),
  );
  const placeInScene = (box: SceneBox): SceneBox => {
    const drawerId = fixedRunners.has(box.id) ? undefined : drawerByPart.get(box.partKey);
    if (drawerId) box = { ...box, drawerId };
    const dz = moving.get(box.partKey);
    if (dz && drawerId) return { ...box, centre: { ...box.centre, z: box.centre.z + dz } };
    const dx = box.leafId && parking[box.leafId];
    return dx ? { ...box, centre: { ...box.centre, x: box.centre.x + dx } } : box;
  };
  const hinges = mountedHinges(result, panelByKey, catalog);
  const cams = mountedCams(result, catalog);
  return {
    panels: [...panels, ...glazing].map(placeInScene),
    profiles: profiles.map(placeInScene),
    leaves,
    ...(drawers.length && { drawers }),
    ...(fittings.length && { fittings }),
    ...(hinges.length && { mountedHinges: hinges }),
    ...(mountedRunners.length && { mountedRunners }),
    ...(cams.length && { mountedCams: cams }),
    ...(bounds === undefined ? {} : { bounds }),
  };
}
