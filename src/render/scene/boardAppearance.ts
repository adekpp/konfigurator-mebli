import type { Board } from '@/core/catalog/types';

export type BoardFinish = 'oak' | 'matte' | 'silk' | 'softMatte';

interface BoardAppearance {
  readonly color: string;
  readonly finish: BoardFinish;
  readonly swatchTexture?: string;
}

/** Podgląd materiału. Skala i kolor służą wizualizacji, a dane zamówienia pozostają w katalogu. */
export function boardAppearance(board: Pick<Board, 'kind' | 'previewColor' | 'decorCode'>): BoardAppearance {
  if (board.decorCode === 'H1145 ST10') {
    return {
      color: board.previewColor ?? '#c4a78a',
      finish: 'oak',
      swatchTexture: 'materials/oak-veneer.webp',
    };
  }
  const finish = board.decorCode?.endsWith(' PM')
    ? 'softMatte'
    : board.kind === 'hdf' || board.decorCode?.endsWith(' SM')
      ? 'silk'
      : 'matte';
  return { color: board.previewColor ?? (board.kind === 'hdf' ? '#e2ddd3' : '#f3f0e9'), finish };
}
