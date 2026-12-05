import type { LinearPart, Panel, SlidingFrontLayout } from '@/core/engine/types';
import type { Niche } from '@/core/model/schema';
import { FOCUS_II_WORKSHOP_NOTE, geminiMachining } from '@/core/outputs/geminiMachining';
import { collectFrame, type FramedLeaf, planFramedLeaf } from './framedLeaf';
import { nicheTrackInstruction } from './niche';
import type { UnitSteps } from './steps';

interface Leaf {
  readonly filling: { key: string; panel?: Panel };
  readonly frame?: FramedLeaf;
  readonly profiles: readonly LinearPart[];
  readonly channel: number;
  readonly number: number;
}

interface Front {
  readonly code: string;
  readonly layout: SlidingFrontLayout;
  readonly leaves: readonly Leaf[];
  readonly tracks: readonly LinearPart[];
  readonly side?: 'front' | 'rear';
}

export function collectFronts(
  plan: UnitSteps,
  layouts: readonly SlidingFrontLayout[],
  linear: readonly LinearPart[],
  codes?: ReadonlyMap<string, string>,
): Front[] | undefined {
  const fronts: Front[] = [];
  const rearModules = new Set(layouts.filter(({ side }) => side === 'rear').map(({ tierId }) => tierId));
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
    const system = plan.catalog.slidingSystem(layout.systemId);
    for (const [index, leaf] of layout.leaves.entries()) {
      const key = leaf.fillingKey;
      const panel = key && plan.panels.get(key);
      if (!key || !system || tracks.length !== layout.tracks.length) return undefined;
      const leafPrefix = `${layout.partPrefix}/SK${index + 1}-`;
      const profiles = linearByItem.filter((part) => part.key.startsWith(leafPrefix));
      const frame = system.frame && collectFrame(leaf, profiles, layout.side === 'rear');
      if (system.frame ? !frame : !panel) return undefined;
      leaves.push({
        filling: { key, ...(panel && { panel }) },
        profiles,
        ...(frame && { frame }),
        channel: leaf.channel,
        number: index + 1,
      });
    }
    const code = codes?.get(layout.tierId);
    const side = rearModules.has(layout.tierId) ? (layout.side ?? 'front') : undefined;
    const location = side ? (side === 'rear' ? 'Tył' : 'Przód') : undefined;
    const label = [code, location]
      .filter(Boolean)
      .map((part) => `${part} · `)
      .join('');
    fronts.push({ layout, leaves, tracks, code: label, ...(side && { side }) });
  }
  return fronts;
}

function keys({ filling, frame, profiles }: Leaf): string[] {
  return [...(frame ? frame.fillings.map((f) => f.key) : [filling.key]), ...profiles.map((p) => p.key)];
}

export function planLeaves(plan: UnitSteps, fronts: readonly Front[]): void {
  for (const { leaves, layout, code } of fronts) {
    const system = plan.catalog.slidingSystem(layout.systemId);
    const rear = layout.side === 'rear';
    if (system?.frame) {
      for (const leaf of leaves) if (leaf.frame) planFramedLeaf(plan, leaf.frame, leaf.number, system, code, rear);
      continue;
    }
    const groups = Map.groupBy(leaves, ({ filling, profiles }) =>
      JSON.stringify([
        filling.panel?.boardId,
        filling.panel?.grain,
        filling.panel?.l,
        filling.panel?.w,
        filling.panel?.t,
        filling.panel?.edges,
        filling.panel?.machining,
        profiles.map(({ itemId, length }) => [itemId, length]),
        plan.facts('leaf', ({ assembly }) => assembly.parts.includes(filling.key)).map((item) => item.itemId),
      ]),
    );
    for (const entries of groups.values()) {
      const parts = entries.flatMap(keys);
      const first = entries[0];
      if (!first) continue;
      const facts = plan.facts('leaf', ({ assembly }) => parts.includes(assembly.parts[0] ?? ''));
      const focus = geminiMachining(layout.systemId) === 'focusII';
      plan.add('P2', {
        key: 'assembleLeaf',
        token: first.filling.key,
        action: 'assemble',
        title: `${code}Przygotuj skrzydło na płasko`,
        instruction: focus
          ? `${FOCUS_II_WORKSHOP_NOTE} Na płasko załóż profile Focus II C, kątownik MINI, dwa wózki dolne i dwa wózki górne. Przed podniesieniem skrzydła sprawdź zamocowanie każdej części.`
          : 'Na czystej powierzchni złóż wypełnienie, profile i komplet okuć zgodnie z instrukcją dostarczonego systemu. W skrzydłach złożonych przez dostawcę sprawdź kompletność. Odstaw gotowe skrzydła w zabezpieczonym miejscu.',
        add: parts,
        facts,
        tools: ['driver'],
        warnings: ['orientation', 'verifyHardware'],
        view: rear ? 'rear' : 'top',
        repeat: entries.length,
      });
    }
  }
}

export function planFrontInstallation(plan: UnitSteps, fronts: readonly Front[], niche?: Niche): void {
  for (const { layout, tracks, leaves, code, side } of fronts) {
    const framed = leaves.some((leaf) => leaf.frame);
    const focus = geminiMachining(layout.systemId) === 'focusII';
    const rear = side === 'rear';
    const view = rear ? 'rear' : 'front';
    for (const track of tracks) {
      const item = plan.catalog.item(track.itemId);
      if (item?.kind !== 'track') continue;
      const top = item.position === 'top';
      const prefix = layout.partPrefix.slice(0, layout.partPrefix.lastIndexOf('/'));
      const host = layout.nicheMount
        ? top && layout.nicheMount === 'header'
          ? plan.panels.get(`${prefix}/PT`)
          : undefined
        : plan.panels.get(`${prefix}/${top ? 'top' : 'bottom'}`);
      const facts = plan.facts('track', ({ assembly }) => assembly.parts.includes(track.key));
      plan.add('P9', {
        key: 'track',
        token: track.key,
        action: 'attach',
        title: `${side ? code : ''}Zamontuj ${top ? 'górny' : 'dolny'} tor ${plan.labels[track.key]}`,
        instruction:
          niche && layout.nicheMount
            ? nicheTrackInstruction(top, niche, host)
            : trackInstruction(top, framed, focus, rear),
        add: [track.key],
        context: host ? [host.key] : [],
        facts,
        tools: ['tape', 'pencil', 'drill', 'driver'],
        warnings: ['orientation'],
        ...(side && { view }),
        explode: top ? '-y' : '+y',
      });
    }
    const ordered = leaves.toSorted((a, b) => a.channel - b.channel || a.number - b.number);
    for (const leaf of ordered) {
      const context = [...keys(leaf), ...tracks.map((p) => p.key)];
      const lane = side
        ? leaf.channel === 0
          ? 'wewnętrznym'
          : 'zewnętrznym'
        : leaf.channel === 0
          ? 'tylnym'
          : 'przednim';
      plan.add('P9', {
        key: 'hangLeaf',
        token: leaf.filling.key,
        action: 'hang',
        title: `${code}Osadź skrzydło ${leaf.number} w ${lane} torze`,
        instruction: framed
          ? 'Na stabilnym podparciu sprawdźcie gotową ramę i mocowanie wypełnień. W dwie osoby, z osprzętem odpowiednim do masy skrzydła, wprowadźcie górne prowadniki w wybrany kanał. Ustawcie i opuśćcie dolne wózki na odpowiadający mu tor (rys. 9). Sprawdźcie prowadzenie przed zwolnieniem podparcia.'
          : 'W dwie osoby osadźcie złożone skrzydło w odpowiednich kanałach górnego i dolnego toru zgodnie z instrukcją systemu. Sprawdźcie osadzenie prowadników i wózków przed zwolnieniem podparcia.',
        context,
        focus: leaf.frame ? leaf.frame.fillings.map((f) => f.key) : [leaf.filling.key],
        warnings: ['twoPersons', 'orientation'],
        view,
      });
    }
    plan.add('P10', {
      key: 'adjustLeaf',
      token: layout.frontId,
      action: 'adjust',
      title: `${code}Wyreguluj skrzydła`,
      instruction: framed
        ? 'Kluczem imbusowym 4 mm ustaw dolne wózki według rys. 10 na s. 4 instrukcji RAMA/GAMA. Sprawdź pion obu krawędzi, osadzenie górnych prowadników, zakładki i swobodny przejazd każdego skrzydła.'
        : 'Wyreguluj wózki zgodnie z instrukcją systemu. Sprawdź pion skrzydeł, zakładki i swobodny przesuw w całym zakresie. Jeśli dostarczono szczotki, sprawdź ich ułożenie i luz według instrukcji dostawcy.',
      context: leaves.flatMap(keys),
      focus: leaves.map((leaf) => leaf.filling.key),
      tools: framed ? ['hex4', 'level'] : ['driver', 'level'],
      view,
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
        view: rear ? 'rear' : 'detail',
      });
    }
  }
}

function trackInstruction(top: boolean, framed: boolean, focus: boolean, rear: boolean): string {
  if (framed) {
    return `Ustaw tor zgodnie z przekrojem RAMA/GAMA, rys. 7 na s. 3. Zachowaj orientację względem ${rear ? 'zewnętrznej krawędzi tylnego otworu szafy' : 'frontu zabudowy'}, pion obu torów i rozstaw kanałów. Załóż elementy ustalające i zamocuj tor metodą wskazaną dla dostarczonego zestawu i podłoża.`;
  }
  if (focus) {
    return top
      ? 'Ustaw tor Gemini-Decor według przekroju na s. 1 instrukcji Focus II C. Sprawdź położenie pozycjonerów FIX. Dobierz wkręty do podłoża i wykonaj fazowane otwory w torze.'
      : 'Ustaw tor Gemini-Decor II według przekroju na s. 1 instrukcji Focus II C i sprawdź równoległość z górnym torem. Przed zamocowaniem ustal położenie stoperów HI-TEC. Użyj klipów albo wkrętów z fazowanymi otworami w torze, zależnie od wybranej metody montażu.';
  }
  return 'Ustal położenie w świetle korpusu według instrukcji systemu. Sprawdź, czy dostarczone stopery lub pozycjonery trzeba wsunąć w kanał przed przykręceniem. Sprawdź równoległość torów, zaznacz pozycje wkrętów i przykręć tor do wieńca.';
}
