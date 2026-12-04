import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, Panel, PartKey } from '@/core/engine/types';
import { type Axis6, IDENTITY_AXES } from '@/core/geometry/axis6';
import { panelWorldBox, toWorld } from '@/core/geometry/panelFrame';
import type { Box3, Vec3 } from '@/core/geometry/vec';
import { frameBox } from './frameBox';

export type Surface = 'laminate' | 'wood' | 'back' | 'raw' | 'band' | 'metal' | 'mirror' | 'mirrorBack' | 'glass';

export interface SceneBox {
  readonly id: string;
  readonly partKey: PartKey;
  readonly leafId?: string;
  readonly centre: Vec3;
  /** Przybliżony odcień dekoru na licach formatki. */
  readonly faceColor?: string;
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
}

export interface SceneModel {
  readonly panels: readonly SceneBox[];
  readonly profiles: readonly SceneBox[];
  readonly leaves: readonly SceneLeaf[];
  readonly bounds?: Box3;
}

export type SceneCatalog = Pick<Catalog, 'board'>;

const metalSurfaces = ['metal', 'metal', 'metal', 'metal', 'metal', 'metal'] as const;

function panelBox(panel: Panel, catalog?: SceneCatalog, leafId?: string): SceneBox {
  const { key, l, w, t, placement, edges, boardId } = panel;
  const board = catalog?.board(boardId);
  const laminate = panel.role === 'back' ? 'back' : board?.grain ? 'wood' : 'laminate';
  return {
    id: key,
    partKey: key,
    ...(board?.previewColor === undefined ? {} : { faceColor: board.previewColor }),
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

/** Reprezentacja w milimetrach, bez zależności od renderera lub przeglądarki. */
export function buildSceneModel(result: Pick<BuildResult, 'panels' | 'sliding'>, catalog?: SceneCatalog): SceneModel {
  const leafByPanel = new Map<PartKey, string>();
  const panelByKey = new Map(result.panels.map((panel) => [panel.key, panel]));
  const leaves: SceneLeaf[] = [];
  const profiles: SceneBox[] = [];
  const glazing: SceneBox[] = [];

  for (const front of result.sliding) {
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
          else glazing.push(frameBox(filling.key, id, filling.bounds, filling.kind));
        }
        for (const profile of leaf.profiles) profiles.push(frameBox(profile.key, id, profile.bounds, 'metal'));
        return;
      }
      if (fillingKey === undefined) return;
      leafByPanel.set(fillingKey, id);
      const panel = panelByKey.get(fillingKey);
      if (!panel) return;
      const fillingBox = panelWorldBox(panel.placement, panel);
      // Graficzny obrys profili w obwiedni skrzydła, bez wymiarowania przekroju handlowego.
      for (const [side, from, to] of [
        ['L', x0, fillingBox.min.x],
        ['R', fillingBox.max.x, x1],
      ] as const) {
        if (to <= from) continue;
        profiles.push({
          id: `${id}/profile:${side}`,
          partKey: fillingKey,
          leafId: id,
          centre: { x: (from + to) / 2, y: (front.leafY0 + front.leafY1) / 2, z: zCentre },
          size: { x: to - from, y: front.leafY1 - front.leafY0, z: panel.t },
          axes: IDENTITY_AXES,
          surfaces: metalSurfaces,
        });
      }
    });
  }

  let bounds: Box3 | undefined;
  const panels = result.panels.map((panel) => {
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
    return panelBox(panel, catalog, leafByPanel.get(panel.key));
  });
  return { panels: [...panels, ...glazing], profiles, leaves, ...(bounds === undefined ? {} : { bounds }) };
}
