import type { HardwareItem } from '@/core/catalog/types';
import { faceTowards, panelWorldBox } from '@/core/geometry/panelFrame';
import { EPS } from '@/core/numeric/tolerance';
import { canDrill, drill } from '../joints/holes';
import type { HardwarePlacement, Hole, InteriorLeg, Panel } from '../types';

export type FurnitureLeg = Extract<HardwareItem, { kind: 'furnitureLeg' }>;

/** Dwa rzędy podparć pod bokami i przegrodami stojącymi na wieńcu. Dodatkowe pary co najwyżej co 600 mm. */
export function buildFurnitureLegs(bottom: Panel, parts: readonly Panel[], spec: FurnitureLeg, height: number) {
  const box = panelWorldBox(bottom.placement, bottom);
  const inset = spec.plateSize / 2 + 10;
  const left = box.min.x + inset,
    right = box.max.x - inset;
  const rear = box.min.z + inset,
    front = box.max.z - inset;
  if (right - left < spec.plateSize || front - rear < spec.plateSize || bottom.t < 17) return undefined;
  const axes = [left, right];
  for (const part of parts.filter((p) => p.role === 'partition')) {
    const bounds = panelWorldBox(part.placement, part);
    const x = (bounds.min.x + bounds.max.x) / 2;
    if (Math.abs(bounds.min.y - box.max.y) < EPS && x > left && x < right) axes.push(x);
  }
  axes.sort((a, b) => a - b);
  // Blisko skrajnego boku obie podpory mogą dzielić jedną parę. Skrajne osie mają pierwszeństwo.
  const primary = [left];
  for (const x of axes.slice(1, -1)) {
    if (x - (primary.at(-1) ?? left) >= spec.plateSize && right - x >= spec.plateSize) primary.push(x);
  }
  primary.push(right);
  const supports = [left];
  for (const x of primary.slice(1)) {
    const prev = supports.at(-1) ?? left;
    const spans = Math.ceil((x - prev) / 600);
    for (let i = 1; i <= spans; i++) supports.push(prev + ((x - prev) * i) / spans);
  }
  const legs: InteriorLeg[] = [];
  const holes: Hole[] = [];
  const hardware: HardwarePlacement[] = [];
  const down = faceTowards(bottom.placement.axes, '-y');
  for (const x of supports)
    for (const z of [rear, front]) {
      const key = `${bottom.key.slice(0, bottom.key.lastIndexOf('/') + 1)}N${legs.length + 1}`;
      const centre = { x, y: box.min.y - height, z };
      legs.push({
        key,
        itemId: spec.id,
        centre,
        height,
        section: spec.section,
        shaftSize: spec.shaftSize,
        plateSize: spec.plateSize,
      });
      const assembly = { action: 'leg' as const, parts: [bottom.key, key] };
      hardware.push({ itemId: spec.id, position: centre, assembly });
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
          const position = { x: x + (dx * spec.holePitch) / 2, y: box.min.y, z: z + (dz * spec.holePitch) / 2 };
          const hole = {
            ...drill(bottom, down, position, { dia: 2, depth: 2, purpose: 'legMark' }),
            fastener: { dia: 4, depth: 16 },
          };
          if (!canDrill(bottom, hole, bottom.machining)) return undefined;
          holes.push(hole);
          hardware.push({ itemId: 'klimas-kmh-4x16', position, assembly });
        }
    }
  return { legs, holes, hardware };
}
