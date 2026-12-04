import type { LinearPart, Panel, SlidingFrontLayout } from '@/core/engine/types';
import type { UnitSteps } from './steps';

interface Leaf {
  readonly filling: Panel;
  readonly profiles: readonly LinearPart[];
  readonly channel: number;
  readonly number: number;
}

interface Front {
  readonly code: string;
  readonly layout: SlidingFrontLayout;
  readonly leaves: readonly Leaf[];
  readonly tracks: readonly LinearPart[];
}

export function collectFronts(
  plan: UnitSteps,
  layouts: readonly SlidingFrontLayout[],
  linear: readonly LinearPart[],
  codes?: ReadonlyMap<string, string>,
): Front[] | undefined {
  const fronts = [];
  for (const layout of layouts) {
    const linearByItem = linear.filter((part) => part.key.startsWith(`${layout.partPrefix}/`));
    const tracks = linearByItem.filter((part) => plan.catalog.item(part.itemId)?.kind === 'track');
    tracks.sort((a, b) => {
      const first = plan.catalog.item(a.itemId);
      const second = plan.catalog.item(b.itemId);
      return (
        Number(second?.kind === 'track' && second.position === 'top') -
        Number(first?.kind === 'track' && first.position === 'top')
      );
    });
    const leaves = [];
    for (const [index, leaf] of layout.leaves.entries()) {
      const filling = leaf.fillingKey && plan.panels.get(leaf.fillingKey);
      if (!filling || tracks.length !== layout.tracks.length) return undefined;
      const leafPrefix = `${layout.partPrefix}/SK${index + 1}-`;
      const profiles = linearByItem.filter((part) => part.key.startsWith(leafPrefix));
      leaves.push({ filling, profiles, channel: leaf.channel, number: index + 1 });
    }
    const code = codes?.get(layout.tierId);
    fronts.push({ layout, leaves, tracks, code: code ? `${code} · ` : '' });
  }
  return fronts;
}

function keys({ filling, profiles }: Leaf): string[] {
  return [filling.key, ...profiles.map((p) => p.key)];
}

export function planLeaves(plan: UnitSteps, fronts: readonly Front[]): void {
  for (const { leaves, code } of fronts) {
    const groups = Map.groupBy(leaves, ({ filling, profiles }) =>
      JSON.stringify([
        filling.boardId,
        filling.grain,
        filling.l,
        filling.w,
        filling.t,
        filling.edges,
        filling.machining,
        profiles.map(({ itemId, length }) => [itemId, length]),
        plan.facts('leaf', ({ assembly }) => assembly.parts.includes(filling.key)).map((item) => item.itemId),
      ]),
    );
    for (const entries of groups.values()) {
      const parts = entries.flatMap(keys);
      const first = entries[0];
      if (!first) continue;
      const facts = plan.facts('leaf', ({ assembly }) => parts.includes(assembly.parts[0] ?? ''));
      plan.add('P2', {
        key: 'assembleLeaf',
        token: first.filling.key,
        action: 'assemble',
        title: `${code}Przygotuj skrzydło na płasko`,
        instruction:
          'Na czystej powierzchni złóż wypełnienie, profile i komplet okuć zgodnie z instrukcją dostarczonego systemu. W skrzydłach złożonych przez dostawcę sprawdź kompletność. Odstaw gotowe skrzydła w zabezpieczonym miejscu.',
        add: parts,
        facts,
        tools: ['driver'],
        warnings: ['orientation', 'verifyHardware'],
        view: 'top',
        repeat: entries.length,
      });
    }
  }
}

export function planFrontInstallation(plan: UnitSteps, fronts: readonly Front[]): void {
  for (const { layout, tracks, leaves, code } of fronts) {
    for (const track of tracks) {
      const item = plan.catalog.item(track.itemId);
      if (item?.kind !== 'track') continue;
      const top = item.position === 'top';
      const host = plan.panels.get(
        `${layout.partPrefix.slice(0, layout.partPrefix.lastIndexOf('/'))}/${top ? 'top' : 'bottom'}`,
      );
      const facts = plan.facts('track', ({ assembly }) => assembly.parts.includes(track.key));
      plan.add('P9', {
        key: 'track',
        token: track.key,
        action: 'attach',
        title: `Zamontuj ${top ? 'górny' : 'dolny'} tor ${plan.labels[track.key]}`,
        instruction:
          'Ustal położenie w świetle korpusu według instrukcji systemu. Sprawdź, czy dostarczone stopery lub pozycjonery trzeba wsunąć w kanał przed przykręceniem. Sprawdź równoległość torów, zaznacz pozycje wkrętów i przykręć tor do wieńca.',
        add: [track.key],
        context: host ? [host.key] : [],
        facts,
        tools: ['tape', 'pencil', 'drill', 'driver'],
        warnings: ['orientation'],
        explode: top ? '-y' : '+y',
      });
    }
    const ordered = leaves.toSorted((a, b) => a.channel - b.channel || a.number - b.number);
    for (const leaf of ordered) {
      const context = [...keys(leaf), ...tracks.map((p) => p.key)];
      const lane = leaf.channel === 0 ? 'tylnym' : 'przednim';
      plan.add('P9', {
        key: 'hangLeaf',
        token: leaf.filling.key,
        action: 'hang',
        title: `${code}Osadź skrzydło ${leaf.number} w ${lane} torze`,
        instruction:
          'W dwie osoby osadźcie złożone skrzydło w odpowiednich kanałach górnego i dolnego toru zgodnie z instrukcją systemu. Sprawdźcie osadzenie prowadników i wózków przed zwolnieniem podparcia.',
        context,
        focus: [leaf.filling.key],
        warnings: ['twoPersons', 'orientation'],
        view: 'front',
      });
    }
    plan.add('P10', {
      key: 'adjustLeaf',
      token: layout.frontId,
      action: 'adjust',
      title: `${code}Wyreguluj skrzydła`,
      instruction:
        'Wyreguluj wózki zgodnie z instrukcją systemu. Sprawdź pion skrzydeł, zakładki i swobodny przesuw w całym zakresie. Jeśli dostarczono szczotki, sprawdź ich ułożenie i luz według instrukcji dostawcy.',
      context: leaves.flatMap(keys),
      focus: leaves.map((leaf) => leaf.filling.key),
      tools: ['driver', 'level'],
      view: 'front',
    });
    if (layout.softCloseName) {
      plan.add('P10', {
        key: 'softClose',
        token: layout.frontId,
        action: 'adjust',
        title: `${code}Sprawdź i wyreguluj domykacz`,
        instruction: `Projekt przewiduje ${layout.softCloseName}. Potwierdź dokładny wariant i zawartość dostawy. Ustaw domykacz i aktywator zgodnie z instrukcją tego wariantu, następnie sprawdź łagodne domknięcie.`,
        context: leaves.map((leaf) => leaf.filling.key),
        tools: ['driver'],
        warnings: ['verifyHardware'],
        view: 'detail',
      });
    }
  }
}
