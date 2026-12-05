import { Canvas } from '@react-three/fiber';
import { Eye, EyeOff, Wrench } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Box3 as ThreeBox, Vector3 } from 'three';
import type { NicheLayout } from '@/core/engine/layout/niche';
import type { PartKey } from '@/core/engine/types';
import type { Box3 } from '@/core/geometry/vec';
import { buildSceneModel, type SceneDrawer } from '@/render/scene/buildSceneModel';
import { MM_TO_METRES } from '@/render/three/FurnitureBuilder';
import { Button } from '@/ui/components/ui/button';
import { fillingLabel } from '@/ui/selection';
import { CanvasBoundary } from './CanvasBoundary';
import {
  type CameraPreset,
  CameraRig,
  type DrawerAction,
  Furniture,
  type LeafAction,
  StudioLight,
} from './FurnitureCanvas';
import type { Viewport3DProps } from './Viewport3D';

const presets: readonly { readonly id: CameraPreset; readonly label: string; readonly name: string }[] = [
  { id: 'iso', label: 'Perspektywa', name: 'Kamera w perspektywie' },
  { id: 'front', label: 'Na wprost', name: 'Kamera z przodu' },
  { id: 'rear', label: 'Od tyłu', name: 'Kamera od tyłu' },
  { id: 'side', label: 'Z boku', name: 'Kamera z boku' },
];
const EMPTY_HIGHLIGHTS: readonly PartKey[] = [];

function NicheOutline({ niche }: { niche: NicheLayout }) {
  const positions = useMemo(() => {
    const points: number[] = [];
    const depth = niche.opening.zFront;
    for (const [i, point] of niche.survey.entries()) {
      const previous = niche.survey[i - 1];
      if (previous) for (const z of [0, depth]) points.push(previous.x, previous.y, z, point.x, point.y, z);
      points.push(point.x, point.y, 0, point.x, point.y, depth);
    }
    return new Float32Array(points);
  }, [niche]);
  return (
    <group scale={0.001}>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#6d756e" />
      </lineSegments>
      {niche.obstacles.map(({ bounds: { min, max }, id }) => (
        <mesh key={id} position={[(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2]}>
          <boxGeometry args={[max.x - min.x, max.y - min.y, max.z - min.z]} />
          <meshBasicMaterial color="#b46535" transparent opacity={0.42} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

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

function ModuleOutline({ bounds }: { bounds: Box3 }) {
  const box = useMemo(() => {
    const corner = ({ x, y, z }: Box3['min']) => new Vector3(x, y, z).multiplyScalar(MM_TO_METRES);
    return new ThreeBox(corner(bounds.min), corner(bounds.max)).expandByScalar(0.001);
  }, [bounds]);
  return (
    <box3Helper
      args={[box, 0x275b9e]}
      material-depthTest={false}
      material-transparent
      material-opacity={0.8}
      renderOrder={1}
    />
  );
}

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

export default function SceneViewport({
  result,
  catalog,
  selectedKey,
  onSelect,
  partLabel,
  initialCamera = 'iso',
  highlightedKeys = EMPTY_HIGHLIGHTS,
  focus,
  activeModuleBounds,
}: Viewport3DProps) {
  const [opened, setOpened] = useState<string | null>(null);
  const [drawerAction, setDrawerAction] = useState<DrawerAction | null>(null);
  const [doorsHidden, setDoorsHidden] = useState(false);
  const [hardwareVisible, setHardwareVisible] = useState(false);
  const hasRearDoors = result.sliding.some(({ side }) => side === 'rear');
  const accessories = result.interiors.flatMap((layout) => layout.accessories ?? []);
  const picked = accessories.find((a) => a.key === selectedKey);
  const active = opened && opened === picked?.key ? opened : undefined;
  const source = useMemo(() => buildSceneModel(result, catalog, active), [result, catalog, active]);
  const canShowHardware = Boolean(
    source.mountedHinges?.length || source.mountedRunners?.length || source.mountedCams?.length,
  );
  const [view, setView] = useState<{ readonly preset: CameraPreset }>({ preset: initialCamera });
  const [resetAfterFocus, setResetAfterFocus] = useState<number>();
  const [hoveredKey, setHoveredKey] = useState<PartKey | null>(null);
  const [slide, setSlide] = useState<LeafAction | null>(null);
  const selectId = useId();
  const activeFocus = focus?.id !== resetAfterFocus ? focus : undefined;
  const hideDoors = doorsHidden && !activeFocus;
  const model = useMemo(
    () =>
      hideDoors
        ? {
            ...source,
            panels: source.panels.filter((box) => box.leafId === undefined),
            profiles: source.profiles.filter((box) => box.leafId === undefined),
            leaves: [],
          }
        : source,
    [source, hideDoors],
  );
  const doorParts = useMemo(
    () => new Set([...source.panels, ...source.profiles].flatMap((box) => (box.leafId ? [box.partKey] : []))),
    [source],
  );
  const selectedBox =
    model.panels.find((box) => box.partKey === selectedKey) ??
    model.profiles.find((box) => box.partKey === selectedKey);
  const selectedLeaf = selectedBox?.leafId ? model.leaves.find((leaf) => leaf.id === selectedBox.leafId) : undefined;
  const selectedDrawer = model.drawers?.find(({ id }) => id === selectedBox?.drawerId);
  const openedDrawer = model.drawers?.find(({ id }) => id === drawerAction?.id);
  const visibleDrawerAction = !hideDoors && openedDrawer?.behindDoors ? null : drawerAction;
  const selection = selectedBox?.partKey ?? null;
  const glazing = result.sliding.flatMap((front) =>
    front.leaves.flatMap((leaf, index) =>
      leaf.fillings.flatMap((f, i) =>
        f.kind === 'board'
          ? []
          : [
              {
                key: f.key,
                label: fillingLabel(f.kind, index, i, result.sliding.length > 1 ? partLabel?.(f.key) : undefined),
              },
            ],
      ),
    ),
  );
  const DoorVisibilityIcon = hideDoors ? EyeOff : Eye;

  function activate(leafId: string, pointer: boolean) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSlide({ id: leafId, animate: pointer && !reduced });
  }

  function moveDrawer(drawer: SceneDrawer, pointer: boolean) {
    const id = visibleDrawerAction?.id === drawer.id ? null : drawer.id;
    if (id && drawer.behindDoors && !hideDoors) {
      setDoorsHidden(true);
      setSlide(null);
      setResetAfterFocus(focus?.id);
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setDrawerAction({ id, animate: pointer && !reduced });
  }

  function pick(key: PartKey, leafId: string | undefined, drawerId: string | undefined) {
    onSelect(key);
    if (leafId !== undefined) activate(leafId, true);
    const drawer = model.drawers?.find(({ id }) => id === drawerId);
    if (drawer) moveDrawer(drawer, true);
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
      <div
        className="min-h-[clamp(16rem,37svh,30rem)] flex-1 bg-(image:--studio-background) lg:min-h-64"
        style={{ cursor: hoveredKey ? 'pointer' : 'grab' }}
      >
        <CanvasBoundary fallback={<Unavailable />}>
          <Canvas
            camera={{ fov: 36 }}
            dpr={[1, 1.5]}
            frameloop="demand"
            fallback={<Unavailable />}
            onPointerMissed={() => onSelect(null)}
          >
            <StudioLight bounds={model.bounds} />
            {activeModuleBounds && <ModuleOutline bounds={activeModuleBounds} />}
            {result.niches?.map((niche) => (
              <NicheOutline key={niche.unitId} niche={niche} />
            ))}
            <CameraRig
              bounds={model.bounds}
              drawerReach={Math.max(0, ...(model.drawers ?? []).map(({ frontWhenOpen }) => frontWhenOpen))}
              view={view}
              focus={activeFocus}
            />
            <Furniture
              key={active ?? 'normal'}
              model={model}
              showHardware={canShowHardware && hardwareVisible}
              action={slide}
              drawerAction={visibleDrawerAction}
              selectedKey={selection}
              hoveredKey={hoveredKey}
              highlightedKeys={highlightedKeys}
              onHover={setHoveredKey}
              onClick={pick}
            />
          </Canvas>
        </CanvasBoundary>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t bg-card px-2.5 py-2 sm:px-4">
        <fieldset className="flex min-w-0 flex-wrap gap-1">
          <legend className="sr-only">Ustawienie kamery</legend>
          {presets
            .filter(({ id }) => id !== 'rear' || hasRearDoors)
            .map(({ id, label, name }) => (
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
          {canShowHardware && (
            <Button
              type="button"
              size="sm"
              variant={hardwareVisible ? 'secondary' : 'ghost'}
              aria-pressed={hardwareVisible}
              onClick={() => setHardwareVisible(!hardwareVisible)}
            >
              <Wrench aria-hidden="true" />
              Pokaż okucia
            </Button>
          )}
          {(initialCamera !== 'front' || hideDoors) && source.leaves.length > 0 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!hideDoors && selectedLeaf) onSelect(null);
                if (hideDoors && openedDrawer?.behindDoors) setDrawerAction(null);
                setSlide(null);
                setHoveredKey(null);
                setResetAfterFocus(focus?.id);
                setDoorsHidden(!hideDoors);
              }}
            >
              <DoorVisibilityIcon aria-hidden="true" />
              {hideDoors ? 'Pokaż drzwi' : 'Ukryj drzwi'}
            </Button>
          )}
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
              if (hideDoors && doorParts.has(panel.key)) return null;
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
            {!hideDoors &&
              glazing.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            {result.linear
              .filter((part) => !hideDoors || !doorParts.has(part.key))
              .map((part) => (
                <option key={part.key} value={part.key}>
                  {partLabel?.(part.key) ?? part.key}
                </option>
              ))}
            {result.interiors
              .flatMap((layout) => layout.legs ?? [])
              .map((leg) => (
                <option key={leg.key} value={leg.key}>
                  {partLabel?.(leg.key) ?? leg.key} · {leg.section === 'round' ? 'Nóżka okrągła' : 'Nóżka kwadratowa'}
                </option>
              ))}
            {accessories.map((a) => (
              <option key={a.key} value={a.key}>
                {partLabel?.(a.key) ?? a.key} ·{' '}
                {a.kind === 'lift' ? 'Winda ubraniowa' : a.kind === 'shoeRack' ? 'Półka na buty' : 'Spodniarka'}
              </option>
            ))}
            {result.interiors
              ?.flatMap((l) => l.drawers.flatMap((d) => (d.metal ? [d.left, d.right] : [])))
              .map((key) => (
                <option key={key} value={key}>
                  {partLabel?.(key) ?? key}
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
          {selectedDrawer && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={visibleDrawerAction?.id === selectedDrawer.id}
              onClick={(event) => moveDrawer(selectedDrawer, event.detail > 0)}
            >
              Wysunięcie szuflady
            </Button>
          )}
          {model.leaves.length > 0 && (selectedLeaf || initialCamera === 'front') && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedLeaf}
              onClick={(event) => {
                if (selectedLeaf) activate(selectedLeaf.id, event.detail > 0);
              }}
            >
              {selectedLeaf?.hinge ? 'Otwórz / zamknij skrzydło' : 'Przesuń skrzydło'}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
