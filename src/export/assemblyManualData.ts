import type { AssemblyStep, AssemblyTool, AssemblyWarning } from '@/core/assembly/types';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { hasRearSlidingFront } from '@/core/model/traverse';
import { PANEL_NAMES } from '@/core/outputs/labels';
import { formatNumber } from '@/i18n/pl';

export const TOOL_NAMES: Record<AssemblyTool, string> = {
  tape: 'Miarka',
  pencil: 'Ołówek',
  drill: 'Wiertarka i wiertła z karty wierceń',
  metalBits: 'Wiertarka i wiertła do metalu Ø5 i Ø8 mm',
  depthStop: 'Ogranicznik głębokości',
  router: 'Frezarka z prowadnicą',
  drillGuide: 'Prowadnik wiertła',
  driver: 'Wkrętak z odpowiednią końcówką',
  hex4: 'Klucz imbusowy 4 mm',
  hammer: 'Młotek',
  level: 'Poziomnica',
  wallDetector: 'Detektor instalacji w ścianie',
  handling: 'Urządzenie do przemieszczania i podnoszenia korpusów z dobranym osprzętem',
};

export const WARNING_NAMES: Record<AssemblyWarning, string> = {
  twoPersons: 'Pracujcie w dwie osoby.',
  orientation: 'Sprawdź lico, otwory i oklejoną krawędź na karcie formatki.',
  diagonals: 'Porównaj obie przekątne przed usztywnieniem korpusu.',
  wallFixing: 'Dobierz mocowanie do podłoża i sprawdź przebieg instalacji.',
  ceiling: 'Zmierz prześwit na całej drodze obracania i stawiania korpusu.',
  verifyHardware: 'Sprawdź zalecenia producenta wybranego okucia.',
};

export interface ManualPart {
  key: string;
  label: string;
  name: string;
  dimensions: string;
  length: number;
  width?: number;
}

export interface ManualHardware {
  itemId: string;
  name: string;
  qty: number;
  unit: string;
  gauge?: {
    kind: 'confirmat' | 'screw' | 'nail' | 'pin' | 'woodDowel' | 'camBore' | 'boltPilot';
    diameter: number;
    length?: number;
  };
  kind: string;
  manufacturerCode?: string;
}

export interface AssemblyManualData {
  name: string;
  furniture: { id: string; code: string; dimensions: string; uprightStation?: string; rearDoors?: true }[];
  parts: ManualPart[];
  hardware: ManualHardware[];
  steps: readonly AssemblyStep[];
  warnings: string[];
  frameManuals?: { title: string; url: string }[];
}

/** Czytelne etykiety, ilości potrzebne w montażu i wymiary gotowe pochodzą z tego samego wyniku co planer. */
export function assemblyManualData(project: Project, design: BuildResult, catalog: Catalog): AssemblyManualData {
  const { steps, blockers } = design.assemblyPlan;
  if (blockers.length) throw new RangeError(blockers.map((blocker) => blocker.message).join(' '));
  if (!steps.length) throw new RangeError('Projekt nie ma kroków montażu.');
  const dimension = (...values: number[]) => `${values.map((value) => formatNumber(value, 3)).join(' × ')} mm`;
  const frameManuals = [...new Set(design.sliding.map((front) => front.systemId))].flatMap((id) => {
    const system = catalog.slidingSystem(id);
    const source = system?.frame && system.sources.find((s) => s.url.endsWith('/rama_gama.pdf'));
    return source ? [{ title: system.name, url: source.url }] : [];
  });
  return {
    name: project.name,
    furniture: project.units.map((unit) => {
      const { id, code, dims: nominal, construction } = unit;
      const niche = design.niches?.find((n) => n.unitId === id);
      const dims = niche?.dims ?? nominal;
      const ceiling = Math.min(niche?.topMin ?? Infinity, project.room?.ceilingH ?? Infinity);
      const a = construction.assembly;
      const rearDoors = hasRearSlidingFront(unit);
      return {
        id,
        code,
        dimensions: niche
          ? `Korpusy ${dimension(dims.w, dims.h, dims.d)} · światło frontu ${dimension(niche.opening.x1 - niche.opening.x0, niche.opening.y1)}`
          : dimension(dims.w, dims.h, dims.d),
        ...(rearDoors && { rearDoors: true as const }),
        ...(a?.mode === 'upright' && {
          uprightStation: `${code} · sufit ${ceiling} mm, wolne z lewej ${a.leftSpace} mm, z prawej ${a.rightSpace} mm, z tyłu ${a.rearSpace} mm (potrzebne ${a.rearWorkingDepth} mm). Podparcie ${a.supportHeight ?? 0} mm nad posadzką. Wkręcanie łącznika wymaga ${a.toolSpace} mm${rearDoors ? '. Uwzględnij opis uzgodnionego usztywnienia i mocowania.' : `, mocowanie kątownika nad wieńcem ${a.anchorSpace} mm.`}${a.liftOverhead === undefined ? '' : ` Osprzęt nad nadstawką ${a.liftOverhead} mm.`}`,
        }),
      };
    }),
    parts: [
      ...design.interiors.flatMap((l) =>
        l.drawers.flatMap(
          (d) =>
            d.metal?.profiles
              .filter((p) => p.role === 'left' || p.role === 'right')
              .map((p) => ({
                key: p.key,
                label: design.partLabels[p.key] ?? p.key,
                name: `Stalowy bok TANDEMBOX ${p.role === 'left' ? 'lewy' : 'prawy'}`,
                dimensions: dimension(d.nl, p.bounds.max.y - p.bounds.min.y),
                length: d.nl,
              })) ?? [],
        ),
      ),
      ...design.interiors.flatMap((layout) =>
        (layout.legs ?? []).map((leg) => ({
          key: leg.key,
          label: design.partLabels[leg.key] ?? leg.key,
          name: catalog.item(leg.itemId)?.name ?? leg.itemId,
          dimensions: dimension(leg.height, leg.plateSize),
          length: leg.height,
          width: leg.plateSize,
        })),
      ),
      ...design.panels.map((p) => ({
        key: p.key,
        label: design.partLabels[p.key] ?? p.key,
        name: PANEL_NAMES[p.role],
        dimensions: dimension(p.l, p.w, p.t),
        length: p.l,
        width: p.w,
      })),
      ...design.interiors.flatMap((layout) =>
        (layout.accessories ?? []).map((a) => ({
          key: a.key,
          label: design.partLabels[a.key] ?? a.key,
          name: catalog.item(a.itemId)?.name ?? a.itemId,
          dimensions: dimension(
            a.bounds.max.x - a.bounds.min.x,
            a.bounds.max.y - a.bounds.min.y,
            a.bounds.max.z - a.bounds.min.z,
          ),
          length: a.bounds.max.x - a.bounds.min.x,
        })),
      ),
      ...design.linear.map((p) => ({
        key: p.key,
        label: design.partLabels[p.key] ?? p.key,
        name: catalog.item(p.itemId)?.name ?? p.itemId,
        dimensions: dimension(p.length),
        length: p.length,
      })),
      ...design.sliding.flatMap((front) =>
        front.leaves.flatMap((leaf) =>
          leaf.fillings
            .filter((f) => f.kind !== 'board')
            .map((f) => ({
              key: f.key,
              label: design.partLabels[f.key] ?? f.key,
              name: catalog.glass(f.materialId)?.name ?? f.materialId,
              dimensions: dimension(f.height, f.width, f.thickness),
              length: f.height,
              width: f.width,
            })),
        ),
      ),
    ],
    hardware: design.bom.hardware.map(({ itemId, name, qty, unit }) => {
      const item = catalog.item(itemId);
      const gauge =
        item?.kind === 'fastener'
          ? { kind: item.fastener, diameter: item.d, length: item.l }
          : item?.kind === 'woodDowel'
            ? { kind: 'woodDowel' as const, diameter: item.d, length: item.l }
            : item?.kind === 'camHousing'
              ? { kind: 'camBore' as const, diameter: item.boreDia }
              : item?.kind === 'camBolt'
                ? { kind: 'boltPilot' as const, diameter: item.pilotDia }
                : item?.kind === 'shelfPin'
                  ? { kind: 'pin' as const, diameter: item.d }
                  : undefined;
      return {
        itemId,
        name,
        qty,
        unit,
        kind: item?.kind ?? '',
        ...(item?.manufacturerCode && { manufacturerCode: item.manufacturerCode }),
        ...(gauge && { gauge }),
      };
    }),
    steps,
    ...(frameManuals.length ? { frameManuals } : {}),
    warnings: [
      ...new Set(
        design.diagnostics
          .filter((d) => d.key === 'leg.load')
          .map(
            (d) => `${d.params.name} — potwierdź dopuszczalne obciążenie i mocowanie w wybranym wieńcu przed użyciem.`,
          ),
      ),
      ...new Set(
        design.diagnostics
          .filter((d) => d.key === 'catalog.unverified')
          .map((d) => {
            const entry = catalog.find(String(d.params.id))?.entry;
            return entry ? `${entry.name} — ${entry.remarks ?? 'potwierdź dane u dostawcy.'}` : String(d.params.id);
          }),
      ),
    ],
  };
}
