import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { decodeProjectJson } from '@/core/model/file';
import { buildSceneModel, type SceneLeaf } from './buildSceneModel';
import { slidingTarget, slidingTravel } from './slidingTravel';

function reference(name: string) {
  const file = new URL(`../../../fixtures/projects/${name}.json`, import.meta.url);
  const decoded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!decoded.ok) throw new Error(`Nie można odczytać wzorca ${name}`);
  return build(decoded.project, defaultCatalog);
}

const r1a = reference('R1a-szafa-przesuwna-2s');
const r1b = reference('R1b-szafa-przesuwna-3s');

describe('model sceny 3D', () => {
  it('osobno modeluje tafle i ramę Laguny, przypina wszystkie segmenty do ruchomego skrzydła', () => {
    const result = reference('M5-laguna-rama-gama');
    const scene = buildSceneModel(result, defaultCatalog);
    const front = result.sliding[0];
    if (!front) throw new Error('Brak frontu Laguny.');
    const rear = buildSceneModel({ ...result, sliding: [{ ...front, side: 'rear' }] }, defaultCatalog);
    for (const [i, leaf] of front.leaves.entries()) {
      const leafId = scene.leaves[i]?.id;
      expect(leafId).toBeDefined();
      for (const part of leaf.fillings) {
        const box = scene.panels.find((box) => box.partKey === part.key);
        expect(box?.leafId).toBe(leafId);
        if (part.kind === 'mirror') {
          expect(box).toMatchObject({
            size: {
              x: expect.closeTo(part.width, 6),
              y: expect.closeTo(part.height, 6),
              z: expect.closeTo(part.thickness, 6),
            },
            surfaces: ['glass', 'glass', 'glass', 'glass', 'mirror', 'mirrorBack'],
          });
          expect(rear.panels.find((panel) => panel.partKey === part.key)?.surfaces.slice(4)).toEqual([
            'mirrorBack',
            'mirror',
          ]);
        }
      }
      for (const profile of leaf.profiles ?? [])
        expect(scene.profiles.find((box) => box.partKey === profile.key)).toMatchObject({ leafId });
    }
    for (const track of front.tracks) {
      const top = track.position === 'top';
      const suffix = top ? '/TG' : '/TD';
      expect(scene.profiles.find((box) => box.partKey.endsWith(suffix))).toMatchObject({
        size: { x: track.length, y: top ? 40 : 15.3, z: top ? 77.2 : 51.7 },
      });
      const depth = track.section?.depth ?? front.trackZone;
      const offset = track.section?.frontOffset ?? 0;
      expect(rear.profiles.find((box) => box.partKey.endsWith(suffix))?.centre.z).toBeCloseTo(
        front.opening.zRear + offset + depth / 2,
      );
    }
  });
  it.each([r1a, r1b])('odwzorowuje wymiary, ramy i środki wszystkich formatek', (result) => {
    const scene = buildSceneModel(result, defaultCatalog);
    expect(scene.panels).toHaveLength(result.panels.length);
    for (const [index, panel] of result.panels.entries()) {
      const { min, max } = panelWorldBox(panel.placement, panel);
      expect(scene.panels[index]).toMatchObject({
        id: panel.key,
        partKey: panel.key,
        size: { x: panel.l, y: panel.w, z: panel.t },
        centre: { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 },
        axes: panel.placement.axes,
      });
    }
    expect(scene.profiles.map((box) => box.partKey).sort()).toEqual(result.linear.map((part) => part.key).sort());
    expect(scene.profiles.every((profile) => profile.surfaces.every((surface) => surface === 'metal'))).toBe(true);
  });

  it('umieszcza surowe i oklejone krawędzie na odpowiednich ścianach bryły', () => {
    const [panel] = r1a.panels;
    if (!panel) throw new Error('Brak boku wzorca');
    const edited = { ...panel, edges: { D1: 'abs-22x0.8-bialy', S2: 'abs-22x0.8-bialy' } };
    const result = { ...r1a, panels: [edited] };
    const scene = buildSceneModel(result, defaultCatalog);
    expect(scene.panels[0]?.surfaces).toEqual(['band', 'raw', 'raw', 'band', 'laminate', 'laminate']);
  });

  it('pokazuje dekor płyty niezależnie od wybranego koloru obrzeża', () => {
    const [panel] = r1a.panels;
    if (!panel) throw new Error('Brak boku wzorca');
    const edited = {
      ...panel,
      boardId: 'egger-h1145-st10-18',
      edges: { D1: 'abs-22x0.8-bialy', S2: 'egger-abs-h1145-st10-23x0.8' },
    };
    const scene = buildSceneModel({ ...r1a, panels: [edited] }, defaultCatalog);
    expect(scene.panels[0]).toMatchObject({
      faceFinish: 'oak',
      boardKind: 'chipboard',
      bandColors: ['#C4A78A', undefined, undefined, '#f0eee7'],
      surfaces: ['band', 'raw', 'raw', 'band', 'wood', 'wood'],
    });
  });

  it('renderuje pusty wynik bez obwiedni', () => {
    expect(buildSceneModel({ panels: [], sliding: [] })).toEqual({
      panels: [],
      profiles: [],
      leaves: [],
    });
  });

  it('umieszcza profile, drążek i oba końce złączy w przestrzeni czterech korpusów', () => {
    const design = reference('M5-korpusy-2x2');
    const scene = buildSceneModel(design, defaultCatalog);
    expect(scene.profiles.map((p) => p.partKey).sort()).toEqual(design.linear.map((p) => p.key).sort());
    const rod = design.interiors.flatMap((interior) => interior.rails)[0];
    if (!rod) throw new Error('Brak drążka we wzorcu.');
    expect(scene.profiles.find((p) => p.partKey === rod.key)?.centre).toEqual({
      x: (rod.from.x + rod.to.x) / 2,
      y: rod.from.y,
      z: rod.from.z,
    });
    expect(scene.profiles.filter((p) => p.leafId !== undefined)).toHaveLength(12);
    expect(scene.fittings).toHaveLength(40);
    const lowLeft = scene.fittings?.filter((p) => p.partKey === 'szafa/lewa.ld/side:R');
    expect(lowLeft).toHaveLength(8);
    expect(lowLeft?.every((p) => p.centre.x === 781.5 && p.centre.y > 0 && p.centre.y < 1800)).toBe(true);
  });
});

function checkTrack(
  leaf: SceneLeaf,
  current: number,
  leaves: readonly SceneLeaf[],
  offsets: ReadonlyMap<string, number>,
) {
  expect(leaf.x0 + current).toBeGreaterThanOrEqual(leaf.start - 1e-6);
  expect(leaf.x1 + current).toBeLessThanOrEqual(leaf.end + 1e-6);
  for (const neighbour of leaves) {
    if (neighbour.id === leaf.id || neighbour.channel !== leaf.channel || neighbour.frontId !== leaf.frontId) continue;
    const neighbourOffset = offsets.get(neighbour.id) ?? 0;
    if (neighbour.index < leaf.index) {
      expect(neighbour.x1 + neighbourOffset).toBeLessThanOrEqual(leaf.x0 + current + 1e-6);
    } else {
      expect(leaf.x1 + current).toBeLessThanOrEqual(neighbour.x0 + neighbourOffset + 1e-6);
    }
  }
}

describe('ruch skrzydeł', () => {
  const { leaves } = buildSceneModel(r1b);

  it('ogranicza ruch lewego skrzydła tylnym skrzydłem, ignorując inne tory', () => {
    const [left, , right] = leaves;
    if (!left || !right) throw new Error('Brak skrzydeł wzorca');
    const offsets = new Map<string, number>();
    expect(slidingTravel(left, leaves, offsets)).toEqual({ min: -2, max: right.x0 - left.x1 });
    const open = slidingTarget(left, leaves, offsets, false);
    expect(open).toBe(764);
    offsets.set(left.id, open);
    expect(slidingTarget(left, leaves, offsets, true)).toBe(0);
  });

  it('po obrocie zestawu od tyłu ogranicza ruch fizyczną kolejnością skrzydeł', () => {
    const rear = leaves.map((leaf) => ({
      ...leaf,
      id: `tyl/${leaf.index}`,
      frontId: 'tyl',
      x0: leaf.start + leaf.end - leaf.x1,
      x1: leaf.start + leaf.end - leaf.x0,
    }));
    const [right, , left] = rear;
    if (!right || !left) throw new Error('Brak skrzydeł wzorca');
    const both = [...leaves, ...rear];
    const offsets = new Map<string, number>();
    expect(slidingTravel(right, both, offsets)).toEqual({ min: left.x1 - right.x0, max: 2 });
    expect(slidingTarget(right, both, offsets, false)).toBe(-764);
  });

  it('każda pozycja pośrednia zachowuje kolejność i granice toru przy dowolnej serii ruchów', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 2 }), fc.boolean()), { maxLength: 35 }), (actions) => {
        const offsets = new Map<string, number>();
        for (const [index, closing] of actions) {
          const leaf = leaves[index];
          if (!leaf) throw new Error('Brak skrzydła wzorca');
          const from = offsets.get(leaf.id) ?? 0;
          const to = slidingTarget(leaf, leaves, offsets, closing);
          for (const t of [0, 0.25, 0.5, 0.75, 1]) checkTrack(leaf, from + t * (to - from), leaves, offsets);
          offsets.set(leaf.id, to);
        }
      }),
    );
  });
});
