import type { HardwarePlacement, Panel } from '@/core/engine/types';
import { axisOf, type SignedAxis, signOf } from '@/core/geometry/axis6';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { AXES, type Box3 } from '@/core/geometry/vec';
import { CONTACT_TOL, EPS } from '@/core/numeric/tolerance';
import type { UnitSteps } from './steps';

const fixedRoles = new Set<Panel['role']>([
  'sideLeft',
  'sideRight',
  'top',
  'bottom',
  'partition',
  'fixedShelf',
  'plinthRear',
  'plinthFront',
]);
const directions: readonly SignedAxis[] = ['+x', '-x', '+y', '-y', '-z', '+z'];
const from: Record<SignedAxis, string> = {
  '+x': 'od prawego boku',
  '-x': 'od lewego boku',
  '+y': 'od strony góry mebla',
  '-y': 'od strony dna mebla',
  '+z': 'od frontu',
  '-z': 'od tyłu',
};
interface Part {
  panel: Panel;
  box: Box3;
}
interface Move {
  part: Part;
  direction: SignedAxis;
}
function centre(part: Part, k: 'x' | 'y' | 'z') {
  return (part.box.min[k] + part.box.max[k]) / 2;
}

/** Prosta droga demontażu. W rowku można przesunąć płytę wzdłuż kanału lub wyjąć ją z otwartego końca. */
function clears(moving: Part, other: Part, direction: SignedAxis): boolean {
  const axis = axisOf(direction),
    sign = signOf(direction);
  const ahead = sign > 0 ? other.box.max[axis] - moving.box.min[axis] : moving.box.max[axis] - other.box.min[axis];
  if (ahead <= CONTACT_TOL) return true;
  if (
    AXES.some(
      (k) =>
        k !== axis &&
        Math.min(moving.box.max[k], other.box.max[k]) - Math.max(moving.box.min[k], other.box.min[k]) <= CONTACT_TOL,
    )
  )
    return true;
  const back = moving.panel.role === 'back' ? moving : other.panel.role === 'back' ? other : undefined;
  const host = back === moving ? other : moving;
  if (
    !back ||
    !host.panel.grooves?.length ||
    Math.min(host.box.max.z, back.box.max.z) - Math.max(host.box.min.z, back.box.min.z) <= EPS
  )
    return false;
  const cross = axisOf(host.panel.placement.axes.n);
  if (Math.min(host.box.max[cross], back.box.max[cross]) - Math.max(host.box.min[cross], back.box.min[cross]) <= EPS)
    return false;
  if (axis === axisOf(host.panel.placement.axes.u)) return true;
  return axis === cross && sign * (centre(moving, cross) - centre(other, cross)) > 0;
}

function canUnlock(fact: HardwarePlacement, parts: Map<string, Part>): boolean {
  const access = fact.assembly.access;
  if (!access) return false;
  const axis = axisOf(access),
    sign = signOf(access);
  // Przyrząd wprowadzamy prostopadle do gniazda. Projekt rezerwuje 40 mm na krótki klucz SW4.
  return ![...parts.values()].some((p) => {
    if (p.panel.key === fact.assembly.parts[1]) return false;
    const at = fact.position;
    if (AXES.some((k) => k !== axis && (at[k] + 3 < p.box.min[k] || at[k] - 3 > p.box.max[k]))) return false;
    const near = sign > 0 ? p.box.min[axis] - at[axis] : at[axis] - p.box.max[axis];
    const far = sign > 0 ? p.box.max[axis] - at[axis] : at[axis] - p.box.min[axis];
    return near < 40 - EPS && far > EPS;
  });
}

/** Odwrócenie możliwego demontażu gwarantuje wsunięcie kołków bez rozginania boków korpusu. */
export function planCamFrame(plan: UnitSteps): boolean {
  const all = [...plan.panels.values()];
  const withBack = all.some((p) => p.grooves?.length);
  const parts = new Map(
    all
      .filter((p) => fixedRoles.has(p.role) || (p.role === 'back' && withBack))
      .map((panel) => [panel.key, { panel, box: panelWorldBox(panel.placement, panel) }]),
  );
  const joins = plan.facts('join').filter((f) => f.assembly.access);
  const moves: Move[] = [];
  while (parts.size) {
    let chosen: Move | undefined;
    for (const part of parts.values()) {
      const joints = joins.filter(
        (f) => f.assembly.parts.includes(part.panel.key) && f.assembly.parts.every((k) => parts.has(k)),
      );
      if (joints.some((f) => !canUnlock(f, parts))) continue;
      for (const direction of directions) {
        const axis = axisOf(direction),
          sign = signOf(direction);
        if (part.panel.role === 'back' && axis === 'z') continue;
        if (
          joints.some((f) => {
            const host = parts.get(f.assembly.parts[0] ?? '');
            const guest = parts.get(f.assembly.parts[1] ?? '');
            if (!host || !guest || axisOf(host.panel.placement.axes.n) !== axis) return true;
            return sign * (centre(part, axis) - centre(host === part ? guest : host, axis)) <= 0;
          })
        )
          continue;
        if ([...parts.values()].every((o) => o === part || clears(part, o, direction))) {
          chosen = { part, direction };
          break;
        }
      }
      if (chosen) break;
    }
    if (!chosen) return false;
    parts.delete(chosen.part.panel.key);
    moves.push(chosen);
  }
  plan.add('P4', {
    key: 'camBench',
    action: 'lay',
    title: 'Przygotuj stanowisko do montażu mimośrodowego',
    instruction:
      'Rozłóż elementy na stabilnych, wyściełanych podporach frontem mebla w dół. Zostaw dostęp do gniazd od spodu i po bokach. Podeprzyj każdą luźną płytę na właściwej wysokości i ustal ją ściskami do czasu zamknięcia ramy. Sprawdź wymiary narzędzia i wolną drogę wsuwania elementów.',
    warnings: ['orientation', 'twoPersons'],
    tools: ['tape'],
  });
  for (const {
    part: { panel },
    direction,
  } of moves.reverse()) {
    const facts = plan.facts(
      'join',
      (f) =>
        Boolean(f.assembly.access) &&
        f.assembly.parts.includes(panel.key) &&
        f.assembly.parts.every((k) => k === panel.key || plan.fitted.has(k)),
    );
    const back = panel.role === 'back';
    plan.add('P4', {
      key: back ? 'camBack' : 'camPanel',
      token: panel.key,
      action: 'insert',
      title: `${back ? 'Wsuń plecy' : 'Ustaw element'} ${plan.labels[panel.key]} ${from[direction]}`,
      instruction: back
        ? 'Wprowadź wszystkie krawędzie płyty w odpowiadające im rowki i utrzymaj podparcie aż do domknięcia.'
        : `Podeprzyj element i nasuń go ${from[direction]}, zgodnie ze strzałką i etykietą.${facts.length ? ' Przed dosunięciem włóż mimośrody w gniazda Ø15 i skieruj strzałki w stronę otworów czołowych na trzpienie. Naprowadź kołki i trzpienie na otwory, po czym dosuń obie płyty. Zablokuj połączenia ręcznie kluczem SW4 zgodnie z instrukcją okucia. Sprawdź przyleganie styków.' : ' Ustal pozycję na podporach do czasu zamontowania sąsiednich płyt.'}`,
      add: [panel.key],
      context: facts.flatMap((f) => f.assembly.parts),
      facts,
      tools: facts.length ? ['hex4'] : [],
      explode: direction,
    });
  }
  return true;
}

export function premountCams(plan: UnitSteps) {
  const groups = Map.groupBy(plan.facts('camMount'), (f) => JSON.stringify([f.assembly.parts[0], f.assembly.access]));
  for (const facts of groups.values()) {
    const first = facts[0];
    const host = first?.assembly.parts[0];
    const access = first?.assembly.access;
    if (!host || !access) continue;
    plan.add('P3', {
      key: 'camMount',
      token: `${host}-${access}`,
      action: 'premount',
      title: `Osadź trzpienie i kołki w ${plan.labels[host]}`,
      instruction:
        'Wkręć trzpienie M200 w otwory Ø5 od strony styku aż do oparcia kołnierza. Osadź kołki w otworach Ø8. Sprawdź wystawanie trzpieni i kołków na próbce. Pozostaw końce kołków wchodzące w drugą płytę bez kleju, aby mebel dało się rozłożyć.',
      context: [host],
      focus: [host],
      facts,
      tools: ['driver'],
      warnings: ['orientation'],
      view: 'detail',
    });
  }
}
