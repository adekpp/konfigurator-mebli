import { lazy, Suspense } from 'react';
import type { BuildResult, PartKey } from '@/core/engine/types';
import type { Box3 } from '@/core/geometry/vec';
import type { SceneCatalog } from '@/render/scene/buildSceneModel';

const SceneViewport = lazy(() => import('./SceneViewport'));

export interface ViewportFocus {
  readonly bounds: Box3;
  readonly id: number;
}

export interface Viewport3DProps {
  readonly result: Pick<BuildResult, 'panels' | 'sliding' | 'interiors' | 'linear' | 'hardware' | 'niches'>;
  readonly catalog?: SceneCatalog;
  readonly selectedKey: PartKey | null;
  readonly onSelect: (key: PartKey | null) => void;
  readonly partLabel?: (key: PartKey) => string;
  readonly initialCamera?: 'iso' | 'front' | 'side';
  readonly highlightedKeys?: readonly PartKey[] | undefined;
  readonly focus?: ViewportFocus | undefined;
  readonly activeModuleBounds?: Box3 | undefined;
}

/** Three.js i renderer są pobierane dopiero po wejściu w tryb 3D. */
export function Viewport3D(props: Viewport3DProps) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-60 flex-1 place-items-center text-muted-foreground text-sm" role="status">
          Ładowanie widoku 3D…
        </div>
      }
    >
      <SceneViewport {...props} />
    </Suspense>
  );
}
