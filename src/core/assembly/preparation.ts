import type { Hole, PartKey } from '@/core/engine/types';
import { faceTowards, panelWorldBox } from '@/core/geometry/panelFrame';
import { approxEq, CONTACT_TOL } from '@/core/numeric/tolerance';
import { premountCams } from './cams';
import { prepareBackGrooves } from './groovedBack';
import type { UnitSteps } from './steps';

function drillSetup(hole: Hole) {
  const face = hole.face === 'A' || hole.face === 'B';
  return {
    stage: face ? 0 : 1,
    token: [face ? 'face' : 'edge', hole.purpose, hole.dia, hole.depth, hole.cb?.dia, hole.cb?.depth].join('-'),
    place: face ? 'w licach' : 'w krawędziach',
  };
}

/** Jeden przyrząd/ustawienie na krok. Otwory usługowe pozostają wyłącznie na kartach formatek. */
export function planDrilling(plan: UnitSteps): void {
  prepareBackGrooves(plan);
  const groups = new Map<string, { hole: Hole; panels: Map<PartKey, number[]> }>();
  for (const [partKey, panel] of plan.panels) {
    for (const [index, hole] of panel.machining.entries()) {
      if (hole.by !== 'diy') continue;
      if (panel.role === 'nicheHeader' && hole.purpose === 'nicheFixing') continue;
      const { token } = drillSetup(hole);
      const group = groups.get(token) ?? { hole, panels: new Map<PartKey, number[]>() };
      const indices = group.panels.get(partKey) ?? [];
      indices.push(index);
      group.panels.set(partKey, indices);
      groups.set(token, group);
    }
  }
  const setups = [...groups.values()].sort((a, b) => drillSetup(a.hole).stage - drillSetup(b.hole).stage);
  for (const { hole, panels } of setups) {
    const { token, place } = drillSetup(hole);
    const depth =
      hole.depth === 'through' ? 'na wylot z podkładem pod płytą' : `na głębokość ${hole.depth} mm z ogranicznikiem`;
    const counter = hole.cb
      ? ` Wykonaj pogłębienie Ø${hole.cb.dia} mm ${hole.cb.depth === undefined ? 'dopasowane do łba wybranego wkrętu' : `na głębokość ${hole.cb.depth} mm`}.`
      : '';
    const drilling = Array.from(panels, ([partKey, holeIndices]) => ({ partKey, holeIndices }));
    plan.add('P1', {
      key: 'drill',
      token,
      action: 'drill',
      title: `Wywierć otwory Ø${hole.dia} mm ${place}`,
      instruction: `Ustal stronę z etykiety, lica A i narożnika D1/S1 na karcie wierceń. Zamocuj płytę i prowadnicę. Wierć w oznaczonych punktach ${depth}.${counter}`,
      context: [...panels.keys()],
      tools: hole.depth === 'through' ? ['drill', 'drillGuide'] : ['drill', 'drillGuide', 'depthStop'],
      warnings: ['orientation'],
      view: 'detail',
      drilling,
    });
  }
}

export function planPremount(plan: UnitSteps): void {
  premountCams(plan);
  const byHost = Map.groupBy(
    plan.facts('rail', (fact) => {
      const item = plan.catalog.item(fact.itemId);
      return fact.assembly.parts.length === 2 && item?.kind === 'railSupport' && item.position === 'end';
    }),
    (fact) => fact.assembly.parts[1],
  );
  const mm = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2, useGrouping: false });
  for (const [host, facts] of byHost) {
    if (!host) continue;
    const panel = plan.panels.get(host);
    const bounds = panel && panelWorldBox(panel.placement, panel);
    const byFace = Map.groupBy(facts, ({ position }) =>
      panel && bounds
        ? faceTowards(panel.placement.axes, approxEq(position.x, bounds.min.x, CONTACT_TOL) ? '-x' : '+x')
        : undefined,
    );
    const bothFaces = byFace.size > 1;
    for (const [face, sockets] of byFace) {
      const positions =
        facts.length > 1 && bounds
          ? sockets
              .map(({ assembly, position }) => {
                const key = assembly.parts[0];
                const code = key ? (plan.labels[key] ?? key) : 'Drążek';
                return `${code}, lico ${face}, ${mm.format(position.y - bounds.min.y)} mm od dołu i ${mm.format(bounds.max.z - position.z)} mm od przedniej krawędzi.`;
              })
              .join(' ')
          : '';
      const checkOpposite = bothFaces
        ? ' Sprawdź również rozmieszczenie i głębokość wkrętów po obu stronach płyty.'
        : '';
      plan.add('P3', {
        key: 'railSockets',
        token: bothFaces ? `${host}:${face}` : host,
        action: 'premount',
        title: `Zamocuj gniazda drążka na ${plan.labels[host]}${bothFaces ? ` (lico ${face})` : ''}`,
        instruction: positions
          ? `Połóż formatkę na płasko i zaznacz osie gniazd. ${positions} Sprawdź, czy całe stopki gniazd mieszczą się na płycie i omijają gotowe otwory. Przenieś rozstaw otworów z zakupionych gniazd i dobierz wkręty według instrukcji dostawcy.${checkOpposite}`
          : 'Połóż formatkę na płasko. Wyznacz pozycje gniazd od właściwego lica według rozmieszczenia drążka. Dobierz wkręty do wspornika i grubości płyty według instrukcji dostawcy.',
        context: [host],
        facts: sockets,
        tools: ['tape', 'pencil', 'driver'],
        warnings: ['orientation', 'verifyHardware'],
        view: 'detail',
      });
    }
  }
}
