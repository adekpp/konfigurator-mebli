import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { materialInputs } from '@/nesting/materials';
import { nestMaterials } from '@/nesting/nestMaterials';
import { presets } from '@/state/presets';

describe.each([presets.r1a, presets.r1b])('rozkrój projektu $name', (project) => {
  const { cutList } = build(project, defaultCatalog);
  const inputs = materialInputs(cutList, defaultCatalog, project.cuttingService);

  it('rozdziela materiały i umieszcza każdą fizyczną sztukę z listy formatek', () => {
    const layouts = nestMaterials(inputs);
    expect(layouts.map((group) => group.boardId).sort()).toEqual(
      [...new Set(cutList.map((row) => row.boardId))].sort(),
    );
    for (const material of layouts) {
      expect(material.unplaced).toEqual([]);
      const placements = material.sheets.flatMap((sheet) => sheet.placements);
      const rows = cutList.filter((row) => row.boardId === material.boardId);
      expect(placements.map((part) => part.id).sort()).toEqual(rows.flatMap((row) => row.partKeys).sort());
      const cutArea = rows.reduce((area, row) => area + row.cutL * row.cutW * row.qty, 0);
      expect(material.utilization).toBeCloseTo(
        cutArea / (material.sheetWidth * material.sheetHeight * material.sheets.length),
      );
    }
  });

  it('ogranicza arkusz do mniejszego z formatu hurtowni i płyty katalogowej', () => {
    const resized = materialInputs(cutList, defaultCatalog, {
      ...project.cuttingService,
      sheet: { l: 5000, w: 200 },
    });
    for (const input of resized) {
      expect(input.sheetWidth).toBe(defaultCatalog.board(input.boardId)?.sheet.l);
      expect(input.sheetHeight).toBe(200);
      expect(input.trim).toBe(project.cuttingService.trim);
      expect(input.kerf).toBe(project.cuttingService.kerf);
    }
    expect(nestMaterials(resized).some((group) => group.unplaced.length > 0)).toBe(true);
  });
});
