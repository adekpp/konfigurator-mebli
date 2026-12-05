import { railSlots } from '@/core/engine/layout/rail';
import type { LinearPart, Panel, PartKey, SlidingFrontLayout } from '@/core/engine/types';
import type { LayoutNode, Project } from '@/core/model/schema';
import { iterateNodes } from '@/core/model/traverse';

type PanelRole = Panel['role'];

export const PANEL_NAMES: Readonly<Record<PanelRole, string>> = {
  sideLeft: 'Bok',
  sideRight: 'Bok',
  top: 'Wieniec',
  bottom: 'Wieniec',
  plinthFront: 'Listwa cokołu',
  plinthRear: 'Listwa cokołu',
  partition: 'Przegroda',
  fixedShelf: 'Półka stała',
  adjShelf: 'Półka ruchoma',
  slidingFilling: 'Wypełnienie skrzydła',
  nicheFiller: 'Maskownica boczna',
  nicheReturn: 'Listwa wsporcza maskownicy',
  nicheHeader: 'Płyta nośna górnego toru',
  nicheFascia: 'Blenda górna',
  hingedLeft: 'Front uchylny lewy',
  hingedRight: 'Front uchylny prawy',
  drawerLeft: 'Bok szuflady',
  drawerRight: 'Bok szuflady',
  drawerFront: 'Czoło szuflady',
  drawerFacade: 'Front zewnętrzny szuflady',
  drawerBack: 'Tył szuflady',
  drawerBottom: 'Dno szuflady',
  drawerSpacer: 'Dystans do prowadnicy',
  back: 'Plecy',
};

const CORPUS_CODES: Readonly<Partial<Record<PanelRole, string>>> = {
  sideLeft: 'BL',
  sideRight: 'BP',
  top: 'WG',
  bottom: 'WD',
  plinthFront: 'CK',
  plinthRear: 'CKT',
};

interface PartIdentity {
  readonly label: string;
  readonly unit: string;
}

interface TierLabels {
  readonly unit: string;
  readonly prefix: string;
  readonly layout: ReadonlyMap<string, string>;
}

/** Numerujemy na podstawie uporządkowanego drzewa, niezależnie od wymiarów i materiału. */
function labelLayout(root: LayoutNode): ReadonlyMap<string, string> {
  const labels = new Map<string, string>();
  let partition = 0;
  let rail = 0;
  let drawer = 0;
  let accessory = 0;
  const shelves = new Map<string, number>();

  function visit(node: LayoutNode, columns: readonly number[]) {
    if (node.kind === 'cell') {
      if (node.insert?.kind === 'rail') {
        const code = `DR${++rail}`;
        for (const { suffix, row, level } of railSlots(node.insert.arrangement)) {
          const suffixCode = `${level === 'lower' ? '-DOL' : ''}${row === 'rear' ? '-TYL' : ''}`;
          labels.set(`rail:${node.insert.id}${suffix}`, `${code}${suffixCode}`);
        }
      }
      if (node.insert && node.insert.kind !== 'rail' && node.insert.kind !== 'drawers') {
        labels.set(`accessory:${node.insert.id}`, `WYP${++accessory}`);
      }
      if (node.insert?.kind === 'drawers') {
        for (const item of node.insert.items) {
          const code = `SF${++drawer}`;
          for (const panel of ['BL', 'BP', 'CZ', 'TY', 'DN', 'DL', 'DP', 'FZ']) {
            labels.set(`drawer:${item.id}:${panel}`, `${code}-${panel}`);
          }
        }
      }
      return;
    }
    for (const [index, child] of node.children.entries()) {
      visit(child, node.axis === 'x' ? [...columns, index + 1] : columns);
      const divider = node.dividers[index];
      if (!divider) continue;
      switch (divider.kind) {
        case 'partition':
          labels.set(`div:${divider.id}`, `PZ${++partition}`);
          break;
        case 'fixedShelf':
        case 'adjShelf': {
          const type = divider.kind === 'fixedShelf' ? 'PS' : 'PR';
          const group = `K${columns.length ? columns.join('.') : '1'}-${type}`;
          const number = (shelves.get(group) ?? 0) + 1;
          shelves.set(group, number);
          labels.set(`div:${divider.id}`, `${group}${number}`);
          break;
        }
        case 'virtual':
          break;
      }
    }
  }

  visit(root, []);
  return labels;
}

export function moduleCode(unit: Project['units'][number], bodyIndex: number, tierIndex: number): string {
  const bodyCode = unit.bodies.length === 1 ? unit.code : `${unit.code}-B${bodyIndex + 1}`;
  return tierIndex === 0 ? bodyCode : `${bodyCode}-K${tierIndex + 1}`;
}

function indexTiers(project: Project): ReadonlyMap<string, TierLabels> {
  const tiers = new Map<string, TierLabels>();
  for (const unit of project.units) {
    if (unit.type === 'builtIn')
      tiers.set(`${unit.id}/niche`, { unit: unit.code, prefix: unit.code, layout: new Map() });
    for (const [b, body] of unit.bodies.entries()) {
      for (const [t, tier] of body.tiers.entries()) {
        const prefix = moduleCode(unit, b, t);
        const layout = new Map(labelLayout(tier.interior));
        let leafNumber = 0;
        const nodeIds = new Set([...iterateNodes(tier.interior)].map((node) => node.id));
        for (const front of unit.fronts) {
          if (front.kind !== 'hinged' || !nodeIds.has(front.covers)) continue;
          for (let index = 0; index < front.leaves; index++)
            layout.set(`hinged:${front.id}:F${index + 1}`, `DU${++leafNumber}`);
        }
        tiers.set(`${unit.id}/${body.id}.${tier.id}`, { unit: unit.code, prefix, layout });
      }
    }
  }
  return tiers;
}

function panelCode(panel: Panel, suffix: string): string {
  const { role } = panel;
  if (role === 'back') return suffix.startsWith('back:') ? `PL${suffix.slice(5)}` : 'PL';
  return CORPUS_CODES[role] ?? suffix;
}

export function identifyParts(
  project: Project,
  panels: readonly Panel[],
  linear: readonly LinearPart[],
  sliding: readonly SlidingFrontLayout[] = [],
  extraKeys: readonly PartKey[] = [],
): ReadonlyMap<PartKey, PartIdentity> {
  const tiers = indexTiers(project);
  const items = new Map<PartKey, PartIdentity>();
  function assign(key: PartKey, panel?: Panel) {
    const [unitId, bodyTier] = key.split('/');
    const tier = tiers.get(`${unitId}/${bodyTier}`);
    const suffix = key.slice(key.lastIndexOf('/') + 1);
    const layer = panel?.role === 'drawerSpacer' ? /^(.*:D[LP])(\.\d+)$/.exec(suffix) : null;
    const layerCode = layer?.[1] && tier?.layout.get(layer[1]);
    const code =
      (layerCode ? layerCode + layer?.[2] : tier?.layout.get(suffix)) ?? (panel ? panelCode(panel, suffix) : suffix);
    items.set(key, {
      label: tier ? `${tier.prefix}-${code}` : key,
      unit: tier?.unit ?? unitId ?? '',
    });
  }
  for (const panel of panels) assign(panel.key, panel);
  for (const part of linear) assign(part.key);
  for (const key of extraKeys) assign(key);
  const rearModules = new Set(sliding.filter(({ side }) => side === 'rear').map(({ tierId }) => tierId));
  const sidedPrefixes = new Map<string, string>();
  for (const layout of sliding) {
    const tier = tiers.get(layout.partPrefix.slice(0, layout.partPrefix.lastIndexOf('/')));
    if (!tier) continue;
    const side = rearModules.has(layout.tierId) ? (layout.side === 'rear' ? '-TYL' : '-PRZ') : '';
    const prefix = tier.prefix + side;
    if (side) sidedPrefixes.set(layout.partPrefix, prefix);
    for (const [i, leaf] of layout.leaves.entries()) {
      for (const [j, part] of leaf.fillings.entries()) {
        const code = leaf.fillings.length === 1 ? 'WP' : `WP${j + 1}`;
        items.set(part.key, { unit: tier.unit, label: `${prefix}-SK${i + 1}-${code}` });
      }
    }
  }
  for (const { key } of linear) {
    const separator = key.lastIndexOf('/');
    const prefix = sidedPrefixes.get(key.slice(0, separator));
    const item = items.get(key);
    if (prefix && item) items.set(key, { ...item, label: `${prefix}-${key.slice(separator + 1)}` });
  }
  return items;
}
