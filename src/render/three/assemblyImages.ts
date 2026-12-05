import { Quaternion, Vector3 } from 'three';
import { type FasteningSymbol, fasteningSymbol } from '@/catalog/fasteningSymbols';
import type { AssemblyCamera, AssemblyStep } from '@/core/assembly/types';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult, HardwarePlacement, Panel } from '@/core/engine/types';
import { dirOf } from '@/core/geometry/axis6';
import { faceNormalWorld, toWorld } from '@/core/geometry/panelFrame';
import { add, scale, type Vec3 } from '@/core/geometry/vec';
import type { SceneBox } from '@/render/scene/buildSceneModel';
import { arrow, checkAnnotations, fittingsGuide, legend, target } from './assemblyNotes';
import { drawAssemblyView, type Frame } from './assemblyProjection';
import { assemblyBoxes, visibleParts } from './assemblyScene';
import { FurnitureBuilder } from './FurnitureBuilder';

export interface AssemblyImages {
  cover: Uint8Array<ArrayBuffer>;
  steps: Record<string, Uint8Array<ArrayBuffer>>;
  overlays: Record<string, string>;
}

const WIDTH = 2000,
  HEIGHT = 1500;
const FRAME: Frame = { x: 65, y: 35, w: WIDTH - 130, h: HEIGHT - 170 };
function viewAxes(pose: AssemblyCamera['pose'], view: AssemblyCamera['view']) {
  const inverse = new Quaternion();
  if (pose === 'lyingOnLeft') inverse.setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2);
  if (pose === 'frontDown' || pose === 'lyingOnBack')
    inverse.setFromAxisAngle(new Vector3(1, 0, 0), pose === 'frontDown' ? -Math.PI / 2 : Math.PI / 2);
  const direction =
    view === 'rear'
      ? new Vector3(-0.06, 0.07, -1)
      : view === 'front'
        ? new Vector3(0.1, 0.055, 1)
        : view === 'top'
          ? new Vector3(0.03, 1, 0.13)
          : new Vector3(0.69, 0.5, 1.22);
  return {
    direction: direction.normalize().applyQuaternion(inverse),
    up: (view === 'top' ? new Vector3(0, 0, -1) : new Vector3(0, 1, 0)).applyQuaternion(inverse),
  };
}

function vector(v: Vec3) {
  return new Vector3(v.x, v.y, v.z);
}

/** Płaskie skrzydło leży na stole z licem skierowanym w stronę widza. */
function tabletopDoorView(outward: number) {
  return {
    direction: new Vector3(outward * 0.1, 0.15, outward).normalize(),
    up: new Vector3(outward, 0, 0),
  };
}

function loosePanelView(panel: Panel, normal: Vec3, edge: boolean) {
  const axes = panel.placement.axes;
  const up = vector(dirOf(edge ? axes.n : axes.v));
  const direction = vector(normal).addScaledVector(up, edge ? 0.36 : 0.12);
  return { direction: direction.normalize(), up };
}

const POSES: Record<AssemblyCamera['pose'], string> = {
  standing: 'Korpus pionowo',
  lyingOnLeft: 'Lewy bok na dole',
  lyingOnBack: 'Tył na dole',
  frontDown: 'Front na dole',
};

function update(builder: FurnitureBuilder, boxes: SceneBox[]) {
  builder.update({ panels: boxes, profiles: [], leaves: [] });
}

function picturedFittings(step: AssemblyStep, catalog: Catalog) {
  const items = new Map<string, { symbol: FasteningSymbol; qty: number }>();
  for (const { itemId, qty } of step.hardware) {
    const item = catalog.item(itemId);
    const symbol = item && fasteningSymbol(item.kind === 'fastener' ? item.fastener : item.kind);
    if (symbol) items.set(itemId, { symbol, qty });
  }
  return items;
}

async function stepFrame(
  ctx: CanvasRenderingContext2D,
  builder: FurnitureBuilder,
  source: SceneBox[],
  step: AssemblyStep,
  fitted: Set<string>,
  design: Pick<BuildResult, 'panels' | 'partLabels'>,
  contact: readonly HardwarePlacement[],
  catalog: Catalog,
  yieldToUI: () => void | Promise<void>,
) {
  const svg: string[] = [];
  const { fresh, visible } = visibleParts(step, fitted);
  const { camera } = step;
  const outward = camera.view === 'rear' ? -1 : 1;
  let axes = viewAxes(camera.pose, camera.view);
  let caption = POSES[camera.pose];
  if (camera.view === 'rear') caption = 'Korpus pionowo · widok od tyłu';
  let marks: Vec3[] = [];
  const symbols = new Map<Vec3, FasteningSymbol>();
  let detailFocus: Vec3[] | undefined;
  let hint = '';
  const offsets = new Map(camera.explode.map((op) => [op.key, scale(dirOf(op.dir), op.dist)]));
  let boxes = source.filter(
    (box) => visible.has(box.partKey) && !(box.id.endsWith('/runner') && ['P1', 'P2'].includes(step.phase)),
  );
  const drilling = step.drilling[0];
  const sample = design.panels.find((panel) => panel.key === (drilling?.partKey ?? camera.focus[0]));
  const undermount = step.titleKey === 'assembly.undermountDrawerRunners';
  if (drilling && sample) {
    const holes = drilling.holeIndices.flatMap((index) => sample.machining[index] ?? []);
    const face = holes[0]?.face;
    if (face) {
      boxes = boxes.filter((box) => box.partKey === sample.key);
      const isEdge = face !== 'A' && face !== 'B';
      axes = loosePanelView(sample, faceNormalWorld(sample.placement.axes, face), isEdge);
      for (const hole of holes.filter((h) => h.face === face)) {
        const point = toWorld(sample.placement, hole);
        const symbol = fasteningSymbol(hole.purpose);
        if (symbol) symbols.set(point, symbol);
        marks.push(point);
      }
      caption = `${design.partLabels[sample.key]} · ${isEdge ? 'krawędź' : 'lico'} ${face}`;
      hint = 'Punkty według karty wierceń';
    }
  } else if (step.titleKey === 'assembly.prepareHinged' && sample) {
    axes = loosePanelView(sample, vector(dirOf(sample.placement.axes.n)), false);
    marks = sample.machining.filter((h) => h.purpose === 'hingeCup').map((h) => toWorld(sample.placement, h));
    caption = `${design.partLabels[sample.key]} · lico A na stole`;
    hint = 'Puszki na stronie wewnętrznej';
  } else if (step.phase === 'P3' && sample) {
    const sockets = contact.map((fact) => fact.position);
    marks = sockets;
    const box = boxes.find((part) => part.partKey === sample.key);
    const normal = vector(dirOf(sample.placement.axes.n));
    const socket = sockets[0];
    if (box && socket && vector(socket).sub(vector(box.centre)).dot(normal) < 0) normal.negate();
    axes = loosePanelView(sample, normal, false);
    caption = `${design.partLabels[sample.key]} · formatka na płasko`;
    hint = step.titleKey === 'assembly.camMount' ? 'Punkty pod trzpienie i kołki ustalające' : 'Miejsce gniazda drążka';
  } else if (step.phase === 'P2' && step.titleKey.startsWith('assembly.frame')) {
    axes = tabletopDoorView(outward);
    caption = camera.view === 'rear' ? 'Rama na stole · lico od tyłu szafy' : 'Rama na stole · widok od frontu';
    for (const box of boxes) {
      if (step.titleKey === 'assembly.frameStart' && box.partKey.endsWith('PRF:R')) {
        offsets.set(box.partKey, { x: 160 * outward, y: 0, z: 0 });
        continue;
      }
      if (!fresh.has(box.partKey) || offsets.has(box.partKey)) continue;
      if (box.partKey.endsWith('PRF:R')) offsets.set(box.partKey, { x: 90 * outward, y: 0, z: 0 });
      else if (box.partKey.endsWith('PRF:L')) offsets.set(box.partKey, { x: -90 * outward, y: 0, z: 0 });
      else if (step.titleKey !== 'assembly.frameStart') offsets.set(box.partKey, { x: 0, y: 95, z: 0 });
    }
    if (step.titleKey === 'assembly.frameGuides') {
      const upper = boxes.find((box) => box.partKey.endsWith('-RG'));
      if (upper)
        marks = [-1, 1].map((side) => ({
          ...upper.centre,
          x: upper.centre.x + side * Math.max(0, upper.size.x / 2 - 65),
        }));
      hint = 'Strefy prowadników · rys. 6 i 8';
    }
  } else if (step.titleKey === 'assembly.furnitureLegs') {
    const workpiece = new Set(step.parts.map((p) => p.key));
    boxes = boxes.filter((b) => workpiece.has(b.partKey));
    axes = { direction: new Vector3(0.3, -1, 0.42).normalize(), up: new Vector3(0, 0, 1) };
    for (const key of fresh) offsets.set(key, { x: 0, y: -35, z: 0 });
    marks = contact.filter((f) => f.itemId === 'klimas-kmh-4x16').map((f) => f.position);
    caption = 'Dolny wieniec spodem do góry';
    hint = 'Nóżki odsunięto, aby pokazać punkty wkrętów';
  } else if (step.titleKey === 'assembly.drawerFacade' && sample) {
    boxes = boxes.filter((b) => b.partKey === sample.key);
    axes = { direction: new Vector3(0, 0.12, -1).normalize(), up: new Vector3(0, 1, 0) };
    marks = sample.machining.map((h) => toWorld(sample.placement, h));
    caption = `${design.partLabels[sample.key]} · wewnętrzne lico frontu`;
    hint = 'Współrzędne i głębokości na karcie wierceń';
  } else if (step.titleKey === 'assembly.drawerRunners' || undermount) {
    const involved = new Set(step.parts.map((p) => p.key));
    boxes = boxes
      .filter((box) => {
        if (!involved.has(box.partKey)) return false;
        if (!undermount) return box.partKey.includes('/drawer:');
        return box.id.endsWith('/runner') || !box.partKey.includes('/drawer:') || /:D[LP](?:\.|$)/.test(box.partKey);
      })
      .map((box) => (box.id.endsWith('/runner') ? { ...box, partKey: box.id } : box));
    caption = undermount ? 'Prowadnice ukryte i ich podparcie' : 'Boki skrzynki i prowadnice';
    hint = undermount ? 'Osie mocowań według kart wierceń' : 'Rozstaw otworów przenieś z okucia';
    if (undermount)
      marks = contact.filter((f) => catalog.item(f.itemId)?.kind === 'fastener').map((fact) => fact.position);
  } else if (step.titleKey === 'assembly.drawerBox' || step.titleKey === 'assembly.drawerBottom') {
    const under = step.titleKey === 'assembly.drawerBottom';
    caption = under ? 'Skrzynka dnem do góry' : 'Skrzynka na stole';
    const recessed = under && step.action === 'attach';
    if (recessed) hint = 'Rozstaw mocowań zatrzasków przenieś z szablonu okucia';
    marks = (recessed ? contact.filter((fact) => fact.assembly.parts.length === 2) : contact).map(
      (fact) => fact.position,
    );
    if (under) axes = { direction: new Vector3(0.65, -0.75, 1.1).normalize(), up: new Vector3(0, -1, 0) };
  } else if (step.phase === 'P2') {
    // W powtarzanych skrzydłach pokazujemy jeden rzeczywisty komplet, przygotowywany osobno na stole.
    const leaf = boxes.find((part) => part.partKey.endsWith('-WP'));
    if (leaf) {
      const prefix = leaf.partKey.slice(0, -2);
      boxes = boxes.filter((box) => box.partKey.startsWith(prefix));
      for (const box of boxes) {
        if (box.partKey.endsWith('PRF:L')) offsets.set(box.partKey, { x: -110 * outward, y: 0, z: 0 });
        if (box.partKey.endsWith('PRF:R')) offsets.set(box.partKey, { x: 110 * outward, y: 0, z: 0 });
        if (box.partKey.endsWith('-KD')) offsets.set(box.partKey, { x: 0, y: -100, z: 0 });
      }
      axes = tabletopDoorView(outward);
      caption = `${design.partLabels[leaf.partKey]} · skrzydło na płasko`;
      hint = step.repeat > 1 ? `Powtórz dla ${step.repeat} skrzydeł` : 'Montaż profili';
    }
  } else {
    if (step.action === 'inventory') {
      boxes = source;
      caption = 'Elementy szafy';
      const xs = boxes
        .filter((box) => box.partKey.endsWith('/side:L') || box.partKey.endsWith('/side:R'))
        .map((box) => box.centre.x);
      if (xs.length) {
        const shift = (Math.max(...xs) - Math.min(...xs)) * 1.18;
        for (const box of boxes) if (/\/SK\d+-/.test(box.partKey)) offsets.set(box.partKey, { x: shift, y: 0, z: 0 });
      }
    }
    if (step.phase === 'P6' && step.action === 'attach')
      axes = { direction: new Vector3(0.35, -1, -0.28).normalize(), up: new Vector3(0, 0, -1) };
    if (step.action === 'finish') {
      boxes = boxes.filter((box) => !/\/SK\d+-/.test(box.partKey));
      if (boxes.length < visible.size) hint = 'Widok z odsłoniętym wnętrzem';
    }
    if (step.action === 'hang') {
      for (const key of fresh) offsets.set(key, { x: 0, y: 35, z: 110 * outward });
      axes =
        camera.view === 'rear'
          ? { direction: new Vector3(-0.69, 0.5, -1.22).normalize(), up: new Vector3(0, 1, 0) }
          : viewAxes('standing', 'iso');
    }
    if (step.action === 'fix') axes = { direction: new Vector3(0.52, 0.67, -1).normalize(), up: new Vector3(0, 1, 0) };
    if (step.titleKey === 'assembly.couple') {
      boxes = boxes.filter((box) => camera.focus.includes(box.partKey));
      const second = camera.focus[1];
      if (second) {
        const side = second.endsWith('/side:L');
        axes = {
          direction: (side ? new Vector3(1, 0.26, 0.65) : new Vector3(0.45, 1, 0.65)).normalize(),
          up: new Vector3(0, 1, 0),
        };
        offsets.set(second, side ? { x: 95, y: 0, z: 0 } : { x: 0, y: 95, z: 0 });
      }
      hint = 'Płyty rozsunięte poglądowo · zgraj osie otworów';
    }
    if (step.titleKey === 'assembly.accessory') {
      boxes = boxes.filter((box) => camera.focus.includes(box.partKey));
      detailFocus = boxes.filter((box) => fresh.has(box.partKey)).map((box) => box.centre);
      axes = { direction: new Vector3(0.25, 0.39, 1).normalize(), up: new Vector3(0, 1, 0) };
      caption = 'Montaż w komorze';
      hint = 'Mocowania po obu stronach';
    } else marks = contact.map((fact) => fact.position);
  }
  if (!boxes.length) throw new RangeError(`Brak części do ilustracji: ${step.title}.`);
  const marked = new Set(fresh);
  if (step.titleKey === 'assembly.drawerRunners' || undermount)
    for (const box of boxes) if (box.id.endsWith('/runner')) marked.add(box.partKey);
  if (!marked.size && ['adjust', 'fix', 'lay', 'seat'].includes(step.action))
    for (const key of camera.focus) marked.add(key);
  const shifted = boxes.map((box) => {
    const displacement = offsets.get(box.partKey);
    return displacement ? { ...box, centre: add(box.centre, displacement) } : box;
  });
  update(builder, shifted);
  if (step.action === 'flip' || step.action === 'raise') {
    const before = step.action === 'flip' ? 'lyingOnLeft' : 'frontDown';
    const old = viewAxes(before, 'iso');
    await drawAssemblyView(
      ctx,
      builder.group,
      shifted,
      { x: 30, y: 100, w: 870, h: 1170 },
      old.direction,
      old.up,
      marked,
      false,
      yieldToUI,
    );
    await drawAssemblyView(
      ctx,
      builder.group,
      shifted,
      { x: 1100, y: 100, w: 870, h: 1170 },
      axes.direction,
      axes.up,
      marked,
      false,
      yieldToUI,
    );
    arrow(svg, { x: 921, y: 690 }, { x: 1079, y: 690 });
    legend(svg, ctx, POSES[before], POSES[camera.pose]);
    return svg;
  }
  const fittings = picturedFittings(step, catalog);
  const guideY = HEIGHT - 220;
  const projection = fittings.size ? { ...FRAME, h: guideY - FRAME.y - 12 } : FRAME;
  const project = await drawAssemblyView(
    ctx,
    builder.group,
    shifted,
    projection,
    axes.direction,
    axes.up,
    marked,
    step.action === 'inventory',
    yieldToUI,
    step.action === 'fix' ? marks : detailFocus,
  );
  // Przy gęstych połączeniach sąsiednie oznaczenia dzielą jeden znacznik ekranowy.
  const placement = new Map(contact.map((fact) => [fact.position, fact]));
  const markerSvg: string[] = [];
  const projected: { x: number; y: number; symbol: FasteningSymbol | undefined }[] = [];
  let hidden = 0;
  for (const world of marks) {
    const fact = placement.get(world);
    const symbol = symbols.get(world) ?? (fact && fittings.get(fact.itemId)?.symbol);
    let position = world;
    let behind = false;
    if (fact && symbol) {
      const onPart = fact.assembly.parts[symbol === 'camHousing' ? 1 : 0];
      const panel = design.panels.find((part) => part.key === onPart);
      const hole = panel?.machining.find((h) => {
        if (h.purpose !== symbol) return false;
        const p = toWorld(panel.placement, h);
        return Math.hypot(p.x - world.x, p.y - world.y, p.z - world.z) < 0.3;
      });
      if (panel && hole && axes.direction.dot(vector(faceNormalWorld(panel.placement.axes, hole.face))) <= 0.01) {
        behind = true;
      }
      const delta = onPart && offsets.get(onPart);
      if (delta) position = add(world, delta);
    }
    const point = project(position);
    if (projected.some((other) => other.symbol === symbol && Math.hypot(other.x - point.x, other.y - point.y) < 15))
      continue;
    if (
      point.x < projection.x ||
      point.x > projection.x + projection.w ||
      point.y < projection.y ||
      point.y > projection.y + projection.h
    )
      continue;
    target(
      markerSvg,
      point,
      step.titleKey === 'assembly.frameGuides' ? 30 : marks.length > 10 ? 9 : 13,
      symbol,
      behind,
    );
    projected.push({ ...point, symbol });
    if (behind) hidden++;
  }
  const hangingPane =
    step.action === 'hang' ? boxes.find((b) => fresh.has(b.partKey) && /-WP(?::|$)/.test(b.partKey)) : undefined;
  for (const box of boxes) {
    const delta = offsets.get(box.partKey);
    if (
      !delta ||
      step.action === 'inventory' ||
      (step.action === 'hang' && box !== hangingPane) ||
      (step.titleKey === 'assembly.frameStart' && !fresh.has(box.partKey))
    )
      continue;
    const site = contact.find((fact) => fact.assembly.parts.includes(box.partKey));
    const end = site?.position ?? box.centre;
    arrow(svg, project(add(end, delta)), project(end));
  }
  hint = checkAnnotations(svg, step, design.panels, visible, boxes, sample, project) || hint;
  if (!hint && fresh.size)
    hint = boxes
      .filter((box) => fresh.has(box.partKey))
      .map((box) => design.partLabels[box.partKey])
      .filter(Boolean)
      .slice(0, 3)
      .join(' · ');
  if (!hint && projected.length) hint = 'Zaznaczono miejsca mocowania';
  if (hidden) hint = 'Przerywany kontur · po drugiej stronie';
  svg.push(...markerSvg);
  if (fittings.size) fittingsGuide(svg, guideY, [...fittings.values()]);
  legend(svg, ctx, caption, hint);
  return svg;
}

async function jpeg(canvas: HTMLCanvasElement): Promise<Uint8Array<ArrayBuffer>> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84));
  if (!blob) throw new Error('Nie udało się zapisać ilustracji montażowej.');
  return new Uint8Array(await blob.arrayBuffer());
}

/** Jedna scena FurnitureBuilder i jedna płaszczyzna druku dla całej instrukcji. Bez odczytu aktywnego viewportu. */
export async function renderAssemblyImages(
  design: BuildResult,
  catalog: Catalog,
  onProgress?: (done: number, total: number) => void,
): Promise<AssemblyImages> {
  const plan = design.assemblyPlan;
  if (plan.blockers.length || !plan.steps.length)
    throw new RangeError(plan.blockers[0]?.message ?? 'Brak kroków montażu.');
  const units = Map.groupBy(assemblyBoxes(design, catalog), (box) => box.partKey.split('/')[0]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Nie można przygotować ilustracji montażowych.');
  const builder = new FurnitureBuilder();
  function clear(context: CanvasRenderingContext2D) {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }
  const fitted = new Map<string, Set<string>>();
  const panels = Map.groupBy(design.panels, (panel) => panel.key.split('/')[0]);
  const hardware = Map.groupBy(design.hardware, (fact) => [fact.itemId, ...fact.assembly.parts].join('|'));
  const bySize = new Map<number, Uint8Array<ArrayBuffer>[]>();
  // Każda instrukcja zachowuje własne opisy wektorowe, ale powtarzalne meble mogą współdzielić identyczne obrazy.
  function intern(bytes: Uint8Array<ArrayBuffer>) {
    const candidates = bySize.get(bytes.length) ?? [];
    for (const candidate of candidates) {
      let i = 0;
      while (i < bytes.length && bytes[i] === candidate[i]) i++;
      if (i === bytes.length) return candidate;
    }
    candidates.push(bytes);
    bySize.set(bytes.length, candidates);
    return bytes;
  }
  let lastYield = performance.now();
  function yieldToUI() {
    if (performance.now() - lastYield < 20) return;
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        lastYield = performance.now();
        resolve();
      }, 0),
    );
  }
  const total = plan.steps.length + 1;
  try {
    clear(ctx);
    onProgress?.(0, total);
    const cols = Math.ceil(Math.sqrt((units.size * WIDTH) / HEIGHT)),
      columns = Math.min(units.size, cols);
    const rows = Math.ceil(units.size / columns);
    const w = WIDTH / columns,
      h = HEIGHT / rows;
    const axes = viewAxes('standing', 'iso');
    let index = 0;
    for (const boxes of units.values()) {
      const x = (index % columns) * w,
        y = Math.floor(index / columns) * h;
      update(builder, boxes);
      await drawAssemblyView(
        ctx,
        builder.group,
        boxes,
        { x, y, w, h: h * 0.92 },
        axes.direction,
        axes.up,
        new Set(),
        true,
        yieldToUI,
      );
      const key = boxes[0]?.partKey;
      const label = key && design.partLabels[key]?.split('-')[0];
      if (label) {
        ctx.fillStyle = '#344c41';
        ctx.textAlign = 'center';
        ctx.font = `bold ${Math.round(Math.min(42, w / 10, h / 13))}px Arial, sans-serif`;
        ctx.fillText(label, x + w / 2, y + h * 0.945);
        ctx.textAlign = 'left';
      }
      index++;
    }
    const cover = await jpeg(canvas);
    onProgress?.(1, total);
    const steps: AssemblyImages['steps'] = {};
    const overlays: AssemblyImages['overlays'] = {};
    for (const [n, step] of plan.steps.entries()) {
      clear(ctx);
      const keys = fitted.get(step.unitId) ?? new Set<string>();
      fitted.set(step.unitId, keys);
      const contact = step.hardware.flatMap(({ itemId, joints }) =>
        joints.flatMap((parts) => hardware.get([itemId, ...parts].join('|')) ?? []),
      );
      const notes = await stepFrame(
        ctx,
        builder,
        units.get(step.unitId) ?? [],
        step,
        keys,
        { panels: panels.get(step.unitId) ?? [], partLabels: design.partLabels },
        contact,
        catalog,
        yieldToUI,
      );
      overlays[step.id] =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${notes.join('')}</svg>`;
      steps[step.id] = intern(await jpeg(canvas));
      onProgress?.(n + 2, total);
    }
    return { cover, steps, overlays };
  } finally {
    builder.dispose();
    canvas.width = 0;
    canvas.height = 0;
  }
}
