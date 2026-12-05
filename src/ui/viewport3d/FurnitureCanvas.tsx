import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MathUtils, type PerspectiveCamera, PMREMGenerator, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PartKey } from '@/core/engine/types';
import type { Box3 } from '@/core/geometry/vec';
import type { SceneModel } from '@/render/scene/buildSceneModel';
import { slidingTarget, slidingTravel } from '@/render/scene/slidingTravel';
import { FurnitureBuilder, MM_TO_METRES } from '@/render/three/FurnitureBuilder';
import type { ViewportFocus } from './Viewport3D';

export type CameraPreset = 'iso' | 'front' | 'rear' | 'side' | 'top';

interface CameraView {
  readonly preset: CameraPreset;
}

const directions = {
  iso: [0.78, 0.43, 1.12],
  front: [0, 0, 1],
  rear: [0, 0, -1],
  side: [1, 0, 0],
  top: [0, 1, 0.001],
} as const;

interface CameraRigProps {
  readonly bounds: Box3;
  readonly drawerReach: number;
  readonly view: CameraView;
  readonly focus: ViewportFocus | undefined;
}

export function CameraRig({ bounds, drawerReach, view, focus }: CameraRigProps) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const canvas = useThree((state) => state.gl.domElement);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const controls = useMemo(() => new OrbitControls(camera), [camera]);
  const fullRadius = Math.max(
    0.1,
    (Math.hypot(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y, bounds.max.z - bounds.min.z) * MM_TO_METRES) /
      2,
  );
  const { min, max } =
    focus?.bounds ??
    (size.width < 650 || view.preset === 'side'
      ? { min: bounds.min, max: { ...bounds.max, z: Math.max(bounds.max.z, drawerReach) } }
      : bounds);
  const focusId = focus?.id;

  useLayoutEffect(() => {
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', 'Model 3D. Klawisze strzałek przesuwają kamerę.');
    controls.connect(canvas);
    controls.listenToKeyEvents(canvas);
    const requestFrame = () => invalidate();
    controls.addEventListener('change', requestFrame);
    return () => {
      controls.removeEventListener('change', requestFrame);
      controls.dispose();
    };
  }, [canvas, controls, invalidate]);

  useLayoutEffect(() => {
    const target = new Vector3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2).multiplyScalar(
      MM_TO_METRES,
    );
    const half = new Vector3(max.x - min.x, max.y - min.y, max.z - min.z).multiplyScalar(MM_TO_METRES / 2);
    const direction = new Vector3(...directions[view.preset]).normalize();
    const right = new Vector3().crossVectors(camera.up, direction).normalize();
    const up = new Vector3().crossVectors(direction, right);
    const extent = (axis: Vector3) => Math.abs(axis.x) * half.x + Math.abs(axis.y) * half.y + Math.abs(axis.z) * half.z;
    const tanV = Math.tan(MathUtils.degToRad(camera.fov) / 2);
    const tanH = tanV * Math.max(0.1, size.width / Math.max(1, size.height));
    const radius = Math.max(0.1, half.length());
    const distance = extent(direction) + 1.1 * Math.max(0.1, extent(right) / tanH, extent(up) / tanV);
    camera.position.copy(target).addScaledVector(direction, distance);
    const near = Math.max(0.01, fullRadius * 0.01);
    camera.near = focusId === undefined ? near : Math.min(near, distance * 0.1);
    camera.far = Math.max(50, distance + fullRadius * 12);
    camera.updateProjectionMatrix();
    controls.target.copy(target);
    controls.minDistance = radius * 0.3;
    controls.maxDistance = Math.max(fullRadius * 10, distance * 1.5);
    controls.update();
    invalidate();
  }, [
    camera,
    controls,
    focusId,
    fullRadius,
    invalidate,
    min.x,
    min.y,
    min.z,
    max.x,
    max.y,
    max.z,
    size.width,
    size.height,
    view,
  ]);

  return null;
}

const shadowVertex = `
varying vec2 floorPosition;
void main() {
  floorPosition = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const shadowFragment = `
varying vec2 floorPosition;
uniform vec2 halfFootprint;
uniform float spread;
void main() {
  vec2 edge = abs(floorPosition) - halfFootprint;
  float distanceToBase = length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0);
  float ambient = 1.0 - smoothstep(-0.02, spread, distanceToBase);
  float contact = 1.0 - smoothstep(-0.01, spread * 0.27, distanceToBase);
  gl_FragColor = vec4(0.17, 0.15, 0.12, ambient * 0.19 + contact * 0.14);
}`;

// Cień na jednej płaszczyźnie opiera się na obrysie mebla. Podgląd nie wymaga dodatkowego przebiegu renderera.
function StudioFloor({ bounds: { min, max } }: { bounds: Box3 }) {
  const width = (max.x - min.x) * MM_TO_METRES;
  const depth = (max.z - min.z) * MM_TO_METRES;
  const spread = Math.max(0.13, Math.min(0.42, depth * 0.35));
  const uniforms = useMemo(
    () => ({ halfFootprint: { value: [width / 2, depth / 2] }, spread: { value: spread } }),
    [width, depth, spread],
  );
  return (
    <mesh
      position={[
        (min.x + max.x) * MM_TO_METRES * 0.5,
        (min.y - 1) * MM_TO_METRES,
        (min.z + max.z) * MM_TO_METRES * 0.5,
      ]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[width + spread * 2, depth + spread * 2]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexShader={shadowVertex}
        fragmentShader={shadowFragment}
        uniforms={uniforms}
      />
    </mesh>
  );
}

export function StudioLight({ bounds }: { bounds?: Box3 }) {
  const { gl, scene, invalidate } = useThree();
  useLayoutEffect(() => {
    const environment = new RoomEnvironment();
    const pmrem = new PMREMGenerator(gl);
    const original = scene.environment;
    const originalIntensity = scene.environmentIntensity;
    const target = pmrem.fromScene(environment, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.72;
    environment.dispose();
    pmrem.dispose();
    invalidate();
    return () => {
      if (scene.environment === target.texture) {
        scene.environment = original;
        scene.environmentIntensity = originalIntensity;
      }
      target.dispose();
    };
  }, [gl, scene, invalidate]);
  return (
    <>
      <hemisphereLight args={['#f5f8ff', '#908274', 0.58]} />
      <directionalLight position={[-3, 5, 4]} color="#fff4e3" intensity={1.18} />
      {bounds && <StudioFloor bounds={bounds} />}
    </>
  );
}

export interface LeafAction {
  readonly id: string;
  readonly animate: boolean;
}

export interface DrawerAction {
  readonly id: string | null;
  readonly animate: boolean;
}

interface Motion {
  readonly id: string;
  readonly from: number;
  readonly to: number;
  readonly start: number;
}

interface FurnitureProps {
  readonly model: SceneModel;
  readonly showHardware: boolean;
  readonly action: LeafAction | null;
  readonly drawerAction: DrawerAction | null;
  readonly selectedKey: PartKey | null;
  readonly hoveredKey: PartKey | null;
  readonly highlightedKeys: readonly PartKey[];
  readonly onHover: (key: PartKey | null) => void;
  readonly onClick: (key: PartKey, leafId: string | undefined, drawerId: string | undefined) => void;
}

const SLIDE_DURATION = 250;

export function Furniture({
  model,
  showHardware,
  action,
  drawerAction,
  selectedKey,
  hoveredKey,
  highlightedKeys,
  onHover,
  onClick,
}: FurnitureProps) {
  const invalidate = useThree((state) => state.invalidate);
  const [builder] = useState(() => new FurnitureBuilder({ baseUrl: import.meta.env.BASE_URL, invalidate }));
  const offsets = useRef(new Map<string, number>());
  const motion = useRef<Motion | null>(null);
  const handled = useRef<LeafAction | null>(null);
  const drawerOffsets = useRef(new Map<string, number>());
  const drawerMotions = useRef<Motion[]>([]);

  useLayoutEffect(() => () => builder.dispose(), [builder]);

  useLayoutEffect(() => {
    builder.update(model);
    motion.current = null;
    offsets.current.clear();
    for (const leaf of model.leaves) builder.setLeafOffset(leaf.id, 0);
    for (const drawer of model.drawers ?? [])
      builder.setDrawerOffset(drawer.id, drawerOffsets.current.get(drawer.id) ?? 0);
    invalidate();
  }, [builder, invalidate, model]);

  useLayoutEffect(() => {
    builder.setHardwareVisible(showHardware, model, offsets.current, drawerOffsets.current);
    invalidate();
  }, [builder, invalidate, model, showHardware]);

  useLayoutEffect(() => {
    builder.highlight(hoveredKey, selectedKey, highlightedKeys);
    invalidate();
  }, [builder, highlightedKeys, hoveredKey, invalidate, selectedKey]);

  useLayoutEffect(() => {
    if (!action || handled.current === action) return;
    handled.current = action;
    const leaf = model.leaves.find((candidate) => candidate.id === action.id);
    if (!leaf) return;
    const from = offsets.current.get(leaf.id) ?? 0;
    const active = motion.current;
    const goal = active?.id === leaf.id ? active.to : from;
    const stops = slidingTravel(leaf, model.leaves, offsets.current);
    // Nawet minimalne przesunięcie pod innym skrzydłem może być granicą zamknięcia.
    const closed = Math.max(stops.min, Math.min(0, stops.max));
    const to = slidingTarget(leaf, model.leaves, offsets.current, Math.abs(goal - closed) > 1e-6);
    motion.current = action.animate && from !== to ? { id: leaf.id, from, to, start: performance.now() } : null;
    if (!motion.current) {
      offsets.current.set(leaf.id, to);
      builder.setLeafOffset(leaf.id, to);
    }
    invalidate();
  }, [action, builder, invalidate, model]);

  useLayoutEffect(() => {
    const start = performance.now();
    const nextOffsets = new Map<string, number>();
    const nextMotions: Motion[] = [];
    for (const { id, travel } of model.drawers ?? []) {
      const from = Math.min(drawerOffsets.current.get(id) ?? 0, travel);
      const to = drawerAction?.id === id ? travel : 0;
      if (drawerAction?.animate && from !== to) {
        nextOffsets.set(id, from);
        nextMotions.push({ id, from, to, start });
      } else {
        nextOffsets.set(id, to);
        builder.setDrawerOffset(id, to);
      }
    }
    drawerOffsets.current = nextOffsets;
    drawerMotions.current = nextMotions;
    if (model.drawers?.length) invalidate();
  }, [builder, drawerAction, invalidate, model]);

  useFrame(() => {
    if (!motion.current && !drawerMotions.current.length) return;
    const time = performance.now();
    if (motion.current) {
      const { id, from, to, start } = motion.current;
      const progress = (time - start) / SLIDE_DURATION;
      const position = MathUtils.lerp(from, to, MathUtils.smoothstep(progress, 0, 1));
      offsets.current.set(id, position);
      builder.setLeafOffset(id, position);
      if (progress >= 1) motion.current = null;
    }
    drawerMotions.current = drawerMotions.current.filter(({ id, from, to, start }) => {
      const progress = (time - start) / SLIDE_DURATION;
      const position = MathUtils.lerp(from, to, MathUtils.smoothstep(progress, 0, 1));
      drawerOffsets.current.set(id, position);
      builder.setDrawerOffset(id, position);
      return progress < 1;
    });
    if (motion.current || drawerMotions.current.length) invalidate();
  });

  function hover(event: ThreeEvent<PointerEvent>) {
    event.stopPropagation();
    onHover((event.object.userData.partKey as PartKey | undefined) ?? null);
  }

  function click(event: ThreeEvent<MouseEvent>) {
    if (event.delta > 5) return;
    event.stopPropagation();
    const { partKey, leafId, drawerId } = event.object.userData as {
      partKey?: PartKey;
      leafId?: string;
      drawerId?: string;
    };
    if (partKey !== undefined) onClick(partKey, leafId, drawerId);
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: R3F raycasting; the native controls below the canvas are keyboard accessible.
    <primitive
      object={builder.group}
      dispose={null}
      onClick={click}
      onPointerMove={hover}
      onPointerOut={() => onHover(null)}
    />
  );
}
