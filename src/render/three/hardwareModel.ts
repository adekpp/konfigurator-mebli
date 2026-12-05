import type { Group } from 'three';
import { hardwareModelFamily } from '@/catalog/hardwareModelFamily';
import type { HardwareItem } from '@/core/catalog/types';
import { jointHardwareModel } from './jointHardwareModel';
import { systemsHardwareModel } from './systemsHardwareModel';

/** Buduje samodzielny model poglądowy w milimetrach. Zwalnianie zasobów należy do jego widoku. */
export function buildHardwareModel(item: HardwareItem): Group | undefined {
  switch (hardwareModelFamily(item)) {
    case 'confirmat':
    case 'camHousing':
    case 'camBolt':
    case 'woodDowel':
      return jointHardwareModel(item);
    case 'hinge':
    case 'hingePlate':
    case 'runner':
    case 'carriage':
    case 'pull':
      return systemsHardwareModel(item);
    default:
      return undefined;
  }
}
