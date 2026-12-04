import type { PanelGroove } from '@/core/engine/types';

const mm = (value: number) => value.toLocaleString('pl-PL', { maximumFractionDigits: 3 });

/** Odległości dotyczą gotowej formatki. D2 jest tylną krawędzią każdej płyty podpierającej HDF. */
export function describeGroove(groove: PanelGroove, length: number): string {
  return `Wpust na licu ${groove.face}, od S1 do S2 (${mm(length)} mm), bliższa ścianka ${mm(groove.inset)} mm od D2, szer. ${mm(groove.width)} mm, gł. ${mm(groove.depth)} mm`;
}
