import type { Panel } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import { describeGroove } from '@/core/outputs/grooves';
import type { UnitSteps } from './steps';

export function prepareBackGrooves(plan: UnitSteps): void {
  for (const panel of plan.panels.values()) {
    if (!panel.grooves?.length) continue;
    const diy = panel.grooves.some((g) => g.by === 'diy');
    plan.add('P1', {
      key: 'backGrooves',
      token: panel.key,
      action: 'premount',
      title: `${diy ? 'Wykonaj' : 'Sprawdź'} wpust pod plecy · ${plan.labels[panel.key]}`,
      instruction: `${panel.grooves.map((g) => describeGroove(g, panel.l)).join('. ')}. ${diy ? 'Sprawdź ustawienie prowadnicy na odpadzie tej samej grubości. Zamocuj płytę na stanowisku. ' : ''}Sprawdź dopasowanie na próbce zakupionego HDF. Płyta powinna swobodnie wejść w rowek.`,
      context: [panel.key],
      tools: diy ? ['router', 'tape'] : ['tape'],
      warnings: ['orientation'],
      view: 'detail',
    });
  }
}

/** Wkładamy każdy arkusz z otwartej prawej strony, zanim nastąpi zamknięcie jego ostatniego rowka. */
export function insertBackBefore(plan: UnitSteps, support: Panel): boolean {
  if (!support.grooves?.length || (support.role !== 'partition' && support.role !== 'sideRight')) return true;
  const host = panelWorldBox(support.placement, support);
  const panels = [...plan.panels.values()];
  const crowns = panels.filter((p) => p.role === 'bottom' || p.role === 'top');
  const sheet = panels.find((p) => {
    if (p.role !== 'back' || plan.fitted.has(p.key)) return false;
    const right = panelWorldBox(p.placement, p).max.x;
    return right > host.min.x && right < host.max.x;
  });
  if (!sheet || !crowns.every((p) => plan.fitted.has(p.key))) return false;
  plan.add('P4', {
    key: 'groovedBack',
    token: sheet.key,
    action: 'insert',
    title: `Wsuń plecy ${plan.labels[sheet.key]} w rowki wieńców`,
    instruction: `Podeprzyj ramę i wyrównaj przekątne. Wsuń arkusz od otwartej strony, prowadząc obie krawędzie w rowkach wieńców, aż trafi w rowek po przeciwnej stronie. Podtrzymuj płytę. Przy dołączaniu elementu ${plan.labels[support.key]} wprowadź ostatnią krawędź HDF w jego rowek. Sprawdź osadzenie przed dokręceniem.`,
    add: [sheet.key],
    context: crowns.map((p) => p.key),
    warnings: ['diagonals'],
    tools: ['tape'],
    explode: '+x',
  });
  return true;
}
