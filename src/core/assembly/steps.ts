import type { Catalog } from '@/core/catalog/types';
import type { HardwarePlacement, LinearPart, Panel, PartKey } from '@/core/engine/types';
import type { SignedAxis } from '@/core/geometry/axis6';
import type { AssemblyCamera, AssemblyStep, Phase } from './types';

type HardwareAction = HardwarePlacement['assembly']['action'];
type StepOptions = Pick<AssemblyStep, 'action' | 'title' | 'instruction'> & {
  key: string;
  token?: string;
  add?: readonly PartKey[];
  context?: readonly PartKey[];
  facts?: readonly HardwarePlacement[];
  tools?: AssemblyStep['tools'];
  warnings?: AssemblyStep['warnings'];
  view?: AssemblyCamera['view'];
  focus?: readonly PartKey[];
  explode?: SignedAxis;
  explodeDistance?: number;
  repeat?: number;
  drilling?: AssemblyStep['drilling'];
};

function stepHardware(facts: readonly HardwarePlacement[]): AssemblyStep['hardware'] {
  const items = new Map<string, { qty: number; joints: Map<string, readonly PartKey[]> }>();
  for (const { itemId, assembly } of facts) {
    const item = items.get(itemId) ?? { qty: 0, joints: new Map<string, readonly PartKey[]>() };
    item.qty++;
    item.joints.set(assembly.parts.join('|'), assembly.parts);
    items.set(itemId, item);
  }
  return Array.from(items, ([itemId, { qty, joints }]) => ({ itemId, qty, joints: [...joints.values()] }));
}

/** Jeden przebieg montażu jednego mebla. Druga szafa ma osobną historię i zależności. */
export class UnitSteps {
  readonly steps: AssemblyStep[];
  readonly fitted: Set<PartKey>;
  readonly remaining: Set<HardwarePlacement>;
  readonly panels: ReadonlyMap<PartKey, Panel>;
  readonly linearLengths: ReadonlyMap<PartKey, number>;
  readonly unitId: string;
  readonly catalog: Catalog;
  readonly labels: Readonly<Record<PartKey, string>>;
  readonly workpiece?: { prefix: string; code: string };
  pose: AssemblyCamera['pose'] = 'standing';

  constructor(
    unitId: string,
    catalog: Catalog,
    panels: readonly Panel[],
    linear: readonly LinearPart[],
    facts: readonly HardwarePlacement[],
    labels: Readonly<Record<PartKey, string>>,
    scope?: { parent: UnitSteps; prefix: string; code: string },
  ) {
    this.unitId = unitId;
    this.catalog = catalog;
    this.labels = labels;
    this.panels = new Map(panels.map((panel) => [panel.key, panel]));
    this.linearLengths = new Map(linear.map((part) => [part.key, part.length]));
    this.steps = scope?.parent.steps ?? [];
    this.fitted = scope?.parent.fitted ?? new Set();
    this.remaining = scope?.parent.remaining ?? new Set(facts);
    if (scope) this.workpiece = { prefix: scope.prefix, code: scope.code };
  }

  facts(action: HardwareAction, where?: (fact: HardwarePlacement) => boolean): HardwarePlacement[] {
    const prefix = this.workpiece && `${this.workpiece.prefix}/`;
    return [...this.remaining].filter(
      (fact) =>
        fact.assembly.action === action &&
        (!prefix || fact.assembly.parts.every((key) => key.startsWith(prefix))) &&
        (!where || where(fact)),
    );
  }

  add(phase: Phase, options: StepOptions): void {
    const { key, action, title, instruction, facts = [], drilling = [], tools = [], repeat = 1 } = options;
    const add = new Set(options.add);
    const context = new Set(options.context);
    const warnings = new Set(options.warnings);
    for (const fact of facts) this.remaining.delete(fact);
    for (const partKey of add) {
      context.delete(partKey);
      this.fitted.add(partKey);
      const panel = this.panels.get(partKey);
      if (!panel) {
        if ((this.linearLengths.get(partKey) ?? 0) > 1500) warnings.add('twoPersons');
        continue;
      }
      const mass = ((this.catalog.board(panel.boardId)?.kgM2 ?? 0) * panel.l * panel.w) / 1e6;
      if (Math.max(panel.l, panel.w) > 1500 || mass > 25) warnings.add('twoPersons');
      if (panel.machining.length || Object.keys(panel.edges).length) warnings.add('orientation');
    }
    const parts: AssemblyStep['parts'] = [
      ...[...add].map((key) => ({ key, state: 'new' as const })),
      ...[...context].map((key) => ({ key, state: 'context' as const })),
    ];
    const focus = options.focus ?? parts.map((part) => part.key);
    const dir = options.explode;
    const explode = dir ? [...add].map((key) => ({ key, dir, dist: options.explodeDistance ?? 80 })) : [];
    const previous = this.steps.at(-1);
    this.steps.push({
      id: [this.unitId, this.workpiece?.prefix, phase, key, options.token].filter(Boolean).join('|'),
      unitId: this.unitId,
      phase,
      action,
      titleKey: `assembly.${key}`,
      title: this.workpiece ? `${this.workpiece.code} · ${title}` : title,
      instruction,
      parts,
      hardware: stepHardware(facts),
      tools,
      warnings: [...warnings],
      repeat,
      drilling,
      camera: {
        pose: this.pose,
        view: options.view ?? 'iso',
        focus,
        explode,
        ...(this.workpiece && { workpiece: this.workpiece.prefix }),
      },
      dependsOn: previous ? [previous.id] : [],
    });
  }
}
