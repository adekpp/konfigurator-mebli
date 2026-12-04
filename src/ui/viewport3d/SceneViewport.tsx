import { Canvas } from '@react-three/fiber';
import { Component, type ReactNode, useId, useMemo, useState } from 'react';
import type { PartKey } from '@/core/engine/types';
import { buildSceneModel } from '@/render/scene/buildSceneModel';
import { Button } from '@/ui/components/ui/button';
import { type CameraPreset, CameraRig, Furniture, type LeafAction, StudioLight } from './FurnitureCanvas';
import type { Viewport3DProps } from './Viewport3D';

const presets: readonly { readonly id: CameraPreset; readonly label: string; readonly name: string }[] = [
  { id: 'iso', label: 'Perspektywa', name: 'Kamera w perspektywie' },
  { id: 'front', label: 'Na wprost', name: 'Kamera z przodu' },
  { id: 'side', label: 'Z boku', name: 'Kamera z boku' },
];
const EMPTY_HIGHLIGHTS: readonly PartKey[] = [];

const roleLabels: Readonly<Record<string, string>> = {
  sideLeft: 'Bok lewy',
  sideRight: 'Bok prawy',
  top: 'Wieniec górny',
  bottom: 'Wieniec dolny',
  plinthFront: 'Cokół przedni',
  plinthRear: 'Listwa tylna',
  back: 'Plecy',
  partition: 'Przegroda',
  fixedShelf: 'Półka stała',
  adjustableShelf: 'Półka ruchoma',
};

function Unavailable() {
  return (
    <div
      className="grid min-h-60 flex-1 place-items-center px-6 text-center text-muted-foreground text-sm"
      role="status"
    >
      Widok 3D jest niedostępny. Wymiary możesz sprawdzić w rzucie 2D.
    </div>
  );
}

class CanvasBoundary extends Component<{ readonly children: ReactNode }, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? <Unavailable /> : this.props.children;
  }
}

export default function SceneViewport({
  result,
  catalog,
  selectedKey,
  onSelect,
  partLabel,
  initialCamera = 'iso',
  highlightedKeys = EMPTY_HIGHLIGHTS,
  focus,
}: Viewport3DProps) {
  const [opened, setOpened] = useState<string | null>(null);
  const accessories = result.interiors.flatMap((layout) => layout.accessories ?? []);
  const picked = accessories.find((a) => a.key === selectedKey);
  const active = opened && opened === picked?.key ? opened : undefined;
  const model = useMemo(() => buildSceneModel(result, catalog, active), [result, catalog, active]);
  const [view, setView] = useState<{ readonly preset: CameraPreset }>({ preset: initialCamera });
  const [resetAfterFocus, setResetAfterFocus] = useState<number>();
  const [hoveredKey, setHoveredKey] = useState<PartKey | null>(null);
  const [slide, setSlide] = useState<LeafAction | null>(null);
  const selectId = useId();
  const profile = model.profiles.find((box) => box.partKey === selectedKey);
  const selectedLeaf = model.leaves.find((leaf) => leaf.partKey === selectedKey || leaf.id === profile?.leafId);
  const selection = profile || result.panels.some((panel) => panel.key === selectedKey) ? selectedKey : null;
  const activeFocus = focus?.id !== resetAfterFocus ? focus : undefined;

  function activate(leafId: string, pointer: boolean) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSlide({ id: leafId, animate: pointer && !reduced });
  }

  function pick(key: PartKey, leafId: string | undefined) {
    onSelect(key);
    if (leafId !== undefined) activate(leafId, true);
  }

  if (!model.bounds) {
    return (
      <div
        className="grid min-h-60 flex-1 place-items-center px-6 text-center text-muted-foreground text-sm"
        role="status"
      >
        Brak formatek do wyświetlenia.
      </div>
    );
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Podgląd 3D">
      <div className="min-h-64 flex-1 bg-muted/40" style={{ cursor: hoveredKey ? 'pointer' : 'grab' }}>
        <CanvasBoundary>
          <Canvas
            camera={{ fov: 36 }}
            dpr={[1, 1.5]}
            frameloop="demand"
            fallback={<Unavailable />}
            onPointerMissed={() => onSelect(null)}
          >
            <StudioLight />
            <CameraRig bounds={model.bounds} view={view} focus={activeFocus} />
            <Furniture
              key={active ?? 'normal'}
              model={model}
              action={slide}
              selectedKey={selection}
              hoveredKey={hoveredKey}
              highlightedKeys={highlightedKeys}
              onHover={setHoveredKey}
              onClick={pick}
            />
          </Canvas>
        </CanvasBoundary>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t bg-background px-3 py-2">
        <fieldset className="flex min-w-0 flex-wrap gap-1">
          <legend className="sr-only">Ustawienie kamery</legend>
          {presets.map(({ id, label, name }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={view.preset === id ? 'secondary' : 'ghost'}
              aria-label={name}
              aria-pressed={view.preset === id}
              onClick={() => {
                setResetAfterFocus(focus?.id);
                setView({ preset: id });
              }}
            >
              {label}
            </Button>
          ))}
        </fieldset>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label htmlFor={selectId} className="sr-only">
            Element modelu
          </label>
          <select
            id={selectId}
            className="h-8 min-w-0 max-w-48 rounded-md border bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
            value={selection ?? ''}
            onChange={(event) => onSelect(event.target.value || null)}
          >
            <option value="">Wybierz element</option>
            {result.panels.map((panel, index) => {
              const leaf = model.leaves.find((candidate) => candidate.partKey === panel.key);
              const fallback = leaf
                ? `Skrzydło ${leaf.index + 1}`
                : (roleLabels[panel.role] ?? `Formatka ${index + 1}`);
              return (
                <option key={panel.key} value={panel.key}>
                  {partLabel?.(panel.key) ?? fallback}
                </option>
              );
            })}
            {result.linear.map((part) => (
              <option key={part.key} value={part.key}>
                {partLabel?.(part.key) ?? part.key}
              </option>
            ))}
            {accessories.map((a) => (
              <option key={a.key} value={a.key}>
                {partLabel?.(a.key) ?? a.key} ·{' '}
                {a.kind === 'lift' ? 'Winda ubraniowa' : a.kind === 'shoeRack' ? 'Półka na buty' : 'Spodniarka'}
              </option>
            ))}
          </select>
          {picked && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={Boolean(active)}
              onClick={() => {
                setSlide(null);
                setOpened(active ? null : picked.key);
              }}
            >
              Pozycja robocza
            </Button>
          )}
          {model.leaves.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedLeaf}
              onClick={(event) => {
                if (selectedLeaf) activate(selectedLeaf.id, event.detail > 0);
              }}
            >
              Przesuń skrzydło
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
