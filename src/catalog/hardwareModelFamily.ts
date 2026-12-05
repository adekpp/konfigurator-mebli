import type { HardwareItem } from '@/core/catalog/types';
import { type FasteningSymbol, fasteningSymbol } from './fasteningSymbols';

type HardwareModelFamily = FasteningSymbol | 'hinge' | 'hingePlate' | 'runner' | 'carriage' | 'pull';

/** Dostępność podglądu sprawdzamy na liście bez dołączania silnika 3D. */
export function hardwareModelFamily(item: HardwareItem): HardwareModelFamily | undefined {
  const joint = fasteningSymbol(item.kind === 'fastener' ? item.fastener : item.kind);
  if (joint) return joint;
  if (item.kind === 'hinge' && /^(?:blum-110|gtv-echc|hettich-sensys)-(?:full|half|inset)$/.test(item.id))
    return 'hinge';
  if (item.kind === 'hingePlate' && (item.id === 'blum-173l6100' || item.id === 'hettich-9071575')) return 'hingePlate';
  if (
    item.kind === 'drawerRunnerPair' &&
    /^(?:(?:gtv-h45-prestige|blum-578)-[1-9]\d{2}|hettich-quadro-v6-[45]00|grass-dynapro-40-500)$/.test(item.id)
  )
    return 'runner';
  if (item.kind === 'slidingKit' && (item.id === 'gemini-wozek-dolny-wd18c' || item.id === 'gemini-wozek-gorny-focus'))
    return 'carriage';
  if (item.kind === 'frontPull' && /^gtv-ray-(128(?:-graphite)?|192|320)$/.test(item.id)) return 'pull';
  return undefined;
}
