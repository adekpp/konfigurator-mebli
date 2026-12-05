import type { HardwareItem } from '@/core/catalog/types';
import { type FasteningSymbol, fasteningSymbol } from './fasteningSymbols';

type HardwareModelFamily = FasteningSymbol | 'hinge' | 'hingePlate' | 'runner';

/** Dostępność podglądu sprawdzamy na liście bez dołączania silnika 3D. */
export function hardwareModelFamily(item: HardwareItem): HardwareModelFamily | undefined {
  const joint = fasteningSymbol(item.kind === 'fastener' ? item.fastener : item.kind);
  if (joint) return joint;
  if (item.kind === 'hinge' && /^(?:blum-110|gtv-echc)-(?:full|half|inset)$/.test(item.id)) return 'hinge';
  if (item.kind === 'hingePlate' && item.id === 'blum-173l6100') return 'hingePlate';
  if (item.kind === 'drawerRunnerPair' && /^(?:gtv-h45-prestige|blum-578)-[1-9]\d{2}$/.test(item.id)) return 'runner';
  return undefined;
}
