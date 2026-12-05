import { Canvas } from '@react-three/fiber';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type BufferGeometry, type Material, Mesh, Box3 as ThreeBox, Vector3 } from 'three';
import type { HardwareItem } from '@/core/catalog/types';
import { MM_TO_METRES } from '@/render/three/FurnitureBuilder';
import { buildHardwareModel } from '@/render/three/hardwareModel';
import { Button } from '@/ui/components/ui/button';
import { type CameraPreset, CameraRig, StudioLight } from './FurnitureCanvas';

const presets: readonly { readonly id: CameraPreset; readonly label: string }[] = [
  { id: 'iso', label: 'Perspektywa' },
  { id: 'front', label: 'Na wprost' },
  { id: 'side', label: 'Z boku' },
  { id: 'top', label: 'Z góry' },
];

function prepareModel(item: HardwareItem) {
  const model = buildHardwareModel(item);
  if (!model) return undefined;
  const box = new ThreeBox().setFromObject(model);
  const size = box.getSize(new Vector3());
  const longest = Math.max(size.x, size.y, size.z);
  const scale = 1 / longest;
  model.scale.multiplyScalar(scale);
  model.position.sub(box.getCenter(new Vector3())).multiplyScalar(scale);
  // Każde okucie wypełnia kadr. Wymiary z katalogu określają proporcje modelu.
  const half = size.multiplyScalar(scale / (2 * MM_TO_METRES));
  const bounds = {
    min: { x: -half.x, y: -half.y, z: -half.z },
    max: { x: half.x, y: half.y, z: half.z },
  };
  return { model, bounds };
}

export default function HardwareModelViewport({
  item,
  fallback,
}: {
  readonly item: HardwareItem;
  readonly fallback: ReactNode;
}) {
  const scene = useMemo(() => prepareModel(item), [item]);
  const [view, setView] = useState<{ readonly preset: CameraPreset }>({ preset: 'iso' });

  useEffect(() => {
    return () => {
      const resources = new Set<BufferGeometry | Material>();
      scene?.model.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        resources.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material])
          resources.add(material);
      });
      for (const resource of resources) resource.dispose();
    };
  }, [scene]);

  return (
    <div className="grid gap-2">
      <div className="h-[min(43dvh,24rem)] min-h-44 cursor-grab overflow-hidden rounded-md border bg-[radial-gradient(ellipse_at_36%_18%,#f8f6f1_5%,#ece9e1_68%,#ddd8ce_100%)] active:cursor-grabbing">
        {scene ? (
          <Canvas camera={{ fov: 36 }} dpr={[1, 1.5]} frameloop="demand" fallback={fallback}>
            <StudioLight />
            <CameraRig bounds={scene.bounds} drawerReach={scene.bounds.max.z} view={view} focus={undefined} />
            <primitive object={scene.model} />
          </Canvas>
        ) : (
          fallback
        )}
      </div>
      {scene && (
        <>
          <fieldset className="flex flex-wrap gap-1">
            <legend className="sr-only">Ustawienie kamery</legend>
            {presets.map(({ id, label }) => (
              <Button
                key={id}
                type="button"
                size="sm"
                variant={view.preset === id ? 'secondary' : 'ghost'}
                aria-pressed={view.preset === id}
                onClick={() => setView({ preset: id })}
              >
                {label}
              </Button>
            ))}
          </fieldset>
          <p className="text-muted-foreground text-xs">Model poglądowy. Przeciągnij, aby obrócić okucie.</p>
        </>
      )}
    </div>
  );
}
