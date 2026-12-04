import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { applyCommand } from '@/core/edit/apply';
import type { EditCommand } from '@/core/edit/commands';
import { build } from '@/core/engine/build';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { boxesInterpenetrate } from '@/core/geometry/vec';
import { decodeProjectFile, decodeProjectJson, encodeProjectFile } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import { buildSceneModel } from '@/render/scene/buildSceneModel';

const OAK = 'egger-h1145-st10-18';
const GREY_25 = 'egger-u708-st9-25';
const WIDE_ABS = 'egger-abs-u708-st9-43x2';

function fixture() {
  const file = new URL('../../fixtures/projects/R1a-szafa-przesuwna-2s.json', import.meta.url);
  const loaded = decodeProjectJson(readFileSync(file, 'utf8'));
  if (!loaded.ok) throw new Error('Nie można odczytać wzorca R1a.');
  const unit = loaded.project.units[0];
  if (!unit) throw new Error('Brakuje szafy R1a.');
  return { project: loaded.project, unit };
}

function edit(project: Project, command: EditCommand) {
  const result = applyCommand(project, command);
  if (!result.ok) throw new Error(result.refusal.code);
  return result.project;
}

describe('materiały i nadpisania formatek (#32)', () => {
  it('grubość płyty całej roli przelicza korpus, światło, położenie drzwi i cięcie', () => {
    const { project, unit } = fixture();
    const next = edit(project, {
      type: 'setMaterials',
      unitId: unit.id,
      materials: { ...unit.materials, carcass: GREY_25, edgeThin: WIDE_ABS },
    });
    const data = build(next, defaultCatalog);
    expect(data.panels.find(({ role }) => role === 'sideLeft')).toMatchObject({ boardId: GREY_25, t: 25 });
    expect(data.sliding[0]?.opening).toMatchObject({ x0: 25, x1: 1575, y0: 125, y1: 2275 });
    expect(data.cutList.find(({ name }) => name === 'Bok')).toMatchObject({ boardId: GREY_25, tNom: 25, cutL: 2298 });
    const boxes = data.panels.map((panel) => panelWorldBox(panel.placement, panel));
    for (const [index, box] of boxes.entries()) {
      expect(boxes.slice(index + 1).some((other) => boxesInterpenetrate(box, other))).toBe(false);
    }
  });

  it('zmienia dekor jednego boku bez przesuwania go i eksportuje wybrany kierunek słojów', () => {
    const { project, unit } = fixture();
    const original = build(project, defaultCatalog).panels.find(({ role }) => role === 'sideLeft');
    if (!original) throw new Error('Brakuje lewego boku.');
    const next = edit(project, {
      type: 'setPartOverride',
      unitId: unit.id,
      partKey: original.key,
      override: { boardId: OAK, grain: false },
    });
    const loaded = decodeProjectFile(encodeProjectFile(next, 'test'));
    if (!loaded.ok) throw new Error('Nie można odczytać nadpisania.');
    const result = build(loaded.project, defaultCatalog);
    const resized = result.panels.find(({ key }) => key === original.key);
    expect(resized).toMatchObject({
      boardId: OAK,
      placement: original.placement,
      t: original.t,
      l: original.l,
      w: original.w,
      grain: false,
      edges: original.edges,
    });
    expect(result.cutList.find(({ partKeys }) => partKeys.includes(original.key))).toMatchObject({
      boardId: OAK,
      grain: false,
    });
    expect(
      buildSceneModel(result, defaultCatalog).panels.find(({ partKey }) => partKey === original.key),
    ).toMatchObject({
      faceColor: '#C4A78A',
    });
  });

  it('sygnalizuje niedopasowaną grubość pojedynczego boku z zachowaniem geometrii korpusu', () => {
    const { project, unit } = fixture();
    const original = build(project, defaultCatalog).panels.find(({ role }) => role === 'sideLeft');
    if (!original) throw new Error('Brakuje lewego boku.');
    const next = edit(project, {
      type: 'setPartOverride',
      unitId: unit.id,
      partKey: original.key,
      override: { boardId: GREY_25 },
    });
    const result = build(next, defaultCatalog);
    expect(result.panels.find(({ key }) => key === original.key)).toEqual(original);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({
        ruleId: 'material.overrideThickness',
        severity: 'error',
        params: expect.objectContaining({ actual: 25, required: 18 }),
        targets: { parts: [original.key] },
      }),
    );
  });

  it('uwzględnia grubszą półkę przed układaniem wnętrza i zgłasza zbyt wąskie obrzeże', () => {
    const { project, unit } = fixture();
    const old = build(project, defaultCatalog);
    const original = old.panels.find(({ role }) => role === 'fixedShelf');
    if (!original) throw new Error('Brakuje półki.');
    const next = edit(project, {
      type: 'setPartOverride',
      unitId: unit.id,
      partKey: original.key,
      override: { boardId: GREY_25 },
    });
    const result = build(next, defaultCatalog);
    const shelf = result.panels.find(({ key }) => key === original.key);
    if (!shelf) throw new Error('Brakuje zmienionej półki.');
    expect(shelf).toMatchObject({ boardId: GREY_25, t: 25 });
    expect(panelWorldBox(shelf.placement, shelf).max.y).toBe(panelWorldBox(original.placement, original).max.y);
    expect(result.diagnostics).toContainEqual(
      expect.objectContaining({ ruleId: 'material.edgeTooNarrow', targets: { parts: [original.key] } }),
    );
  });
});
