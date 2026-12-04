import type { MaterialInput, MaterialLayout } from './materials';
import { nester } from './nester';

export function nestMaterials(materials: readonly MaterialInput[]): MaterialLayout[] {
  return materials.map(({ parts, ...material }) => {
    const layout = nester.nest({ ...material, parts });
    const stockArea = layout.sheets.length * material.sheetWidth * material.sheetHeight;
    let placedArea = 0;
    for (const sheet of layout.sheets) {
      for (const part of sheet.placements) placedArea += part.width * part.height;
    }
    return { ...material, ...layout, utilization: stockArea > 0 ? placedArea / stockArea : 0 };
  });
}
