import { type KeyboardEvent, type PointerEvent, useId, useRef, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import {
  dividerCentre,
  dividerMoveRejection,
  dividerMoveTarget,
  moveDivider,
  snapDivider,
} from '@/core/edit/dividerMove';
import { accessoryFrontRect, accessoryShape } from '@/core/engine/layout/accessoryShape';
import type { InteriorDivider } from '@/core/engine/layout/solve';
import type { BuildResult, InteriorLayout, PartKey } from '@/core/engine/types';
import { panelWorldBox } from '@/core/geometry/panelFrame';
import type { Box3 } from '@/core/geometry/vec';
import type { Project } from '@/core/model/schema';
import { EPS } from '@/core/numeric/tolerance';
import { activeDiagnostics } from '@/core/validation/acceptance';
import { editRefusalMessage, formatBuildDiagnostic, formatMm, pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import type { ViewFocus } from '@/ui/diagnosticTargets';
import type { EditorModule } from '@/ui/modules';
import type { EditorSelection } from '@/ui/selection';
import { DividerPosition } from './DividerPosition';
import './interior-editor.css';

interface InteriorEditorProps {
  readonly activeModule: EditorModule | undefined;
  readonly design: BuildResult;
  readonly project: Project;
  readonly catalog: Catalog;
  readonly selection: EditorSelection | null;
  readonly onSelect: (selection: EditorSelection | null) => void;
  readonly dispatchMany: (commands: readonly EditCommand[]) => void;
  readonly highlightedNodes?: ReadonlySet<string>;
  readonly highlightedParts?: ReadonlySet<PartKey>;
  readonly focus?: ViewFocus | undefined;
  readonly onClearFocus?: () => void;
}

function frame({ min, max }: Box3) {
  return { x: min.x, y: -max.y, width: max.x - min.x, height: max.y - min.y };
}

export function InteriorEditor(props: InteriorEditorProps) {
  const layout = props.design.interiors.find(
    ({ tierId, nodes }) => tierId === props.activeModule?.tier.id && nodes.length > 0,
  );
  if (!layout) return <p className="m-auto p-4 text-muted-foreground text-sm">{pl.drawing.unavailable}</p>;
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Edytor wnętrza">
      <InteriorCanvas key={layout.tierId} {...props} layout={layout} />
    </section>
  );
}

type InteriorCanvasProps = InteriorEditorProps & { readonly layout: InteriorLayout };
type MoveTarget = NonNullable<ReturnType<typeof dividerMoveTarget>>;
type Move = NonNullable<ReturnType<typeof moveDivider>>;
interface Drag {
  readonly project: Project;
  readonly id: string;
  readonly pointerId: number;
  readonly start: number;
  readonly tolerance: number;
  readonly target: MoveTarget;
  readonly levels: readonly (readonly number[])[];
}

function levelsFor(layout: InteriorLayout, divider: InteriorDivider, target: MoveTarget, catalog: Catalog) {
  const equal = (target.min + target.max) / 2;
  if (divider.axis === 'x') return [[equal]];
  const pitch = catalog.data.shelfPins[0]?.pitch;
  const systemLevels =
    pitch && divider.kind === 'adjShelf' ? [-3, -2, -1, 0, 1, 2, 3].map((step) => target.position + step * pitch) : [];
  const neighbours = layout.dividers.filter(
    (other) =>
      other.axis === 'y' &&
      other.nodeId !== divider.nodeId &&
      other.kind !== 'virtual' &&
      (Math.abs(other.bounds.min.x - divider.bounds.max.x) <= 35 ||
        Math.abs(other.bounds.max.x - divider.bounds.min.x) <= 35),
  );
  const rail = layout.rails.find(({ cellId }) => cellId === target.split.children[target.index]?.id);
  const railOffset = rail ? target.position - rail.from.y : 0;
  return [
    systemLevels,
    neighbours.map(dividerCentre),
    [1700 + railOffset, 1200 + railOffset, 1000 + railOffset],
    [equal],
  ];
}

function InteriorCanvas({
  layout,
  activeModule,
  design,
  project,
  catalog,
  selection,
  onSelect,
  dispatchMany,
  highlightedNodes,
  highlightedParts,
  focus,
  onClearFocus,
}: InteriorCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hatchId = useId();
  const drag = useRef<Drag | null>(null);
  const [draft, setDraft] = useState<{ id: string; move: Move } | null>(null);
  const [rejectedMove, setRejectedMove] = useState<{ project: Project; id: string; message: string } | null>(null);
  const root = layout.nodes[0];
  if (!root) return null;
  const outline = frame(root.bounds);
  const margin = Math.max(outline.width, outline.height) * 0.045;
  const focused = focus?.tierId === layout.tierId ? frame(focus.bounds) : undefined;
  const zoomWidth = focused ? Math.max(focused.width, outline.width * 0.35) : outline.width;
  const zoomHeight = focused ? Math.max(focused.height, outline.height * 0.28) : outline.height;
  const zoomX = focused ? focused.x + (focused.width - zoomWidth) / 2 : outline.x;
  const zoomY = focused ? focused.y + (focused.height - zoomHeight) / 2 : outline.y;
  const front = design.sliding.find(({ tierId }) => tierId === layout.tierId);
  const overlaps = front?.overlapCentres ?? [];
  const drawerFronts = new Set(layout.drawers.map((drawer) => drawer.front));
  const shelfAlerts = new Set(
    activeDiagnostics(project, design.diagnostics).flatMap(({ ruleId, targets }) =>
      ruleId.startsWith('shelf.') ? (targets.parts ?? []) : [],
    ),
  );
  const selectedDivider =
    selection?.kind === 'divider' ? layout.dividers.find(({ id }) => id === selection.id) : undefined;
  const targetFor = (divider: InteriorDivider) => dividerMoveTarget(project, layout, divider, overlaps);
  const selectedTarget = selectedDivider && targetFor(selectedDivider);

  function pointerAxis(event: PointerEvent<SVGRectElement>, axis: 'x' | 'y') {
    const matrix = svgRef.current?.getScreenCTM()?.inverse();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { position: axis === 'x' ? x : -y, tolerance: Math.hypot(matrix.a, matrix.b) * 7 };
  }

  function startDrag(event: PointerEvent<SVGRectElement>, divider: InteriorDivider) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.focus();
    onSelect({ kind: 'divider', id: divider.id });
    const target = targetFor(divider);
    const point = pointerAxis(event, divider.axis);
    if (!target || !point) return;
    setRejectedMove(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      project,
      id: divider.id,
      pointerId: event.pointerId,
      start: point.position,
      tolerance: point.tolerance,
      target,
      levels: levelsFor(layout, divider, target, catalog),
    };
  }

  function pointerMove(event: PointerEvent<SVGRectElement>, divider: InteriorDivider) {
    const active = drag.current;
    if (active?.pointerId !== event.pointerId || active.project !== project || active.id !== divider.id) return;
    const point = pointerAxis(event, divider.axis);
    if (!point) return;
    const delta = point.position - active.start;
    if (Math.abs(delta) < active.tolerance / 3) return;
    return snapDivider(active.target, active.target.position + delta, active.tolerance, active.levels, event.altKey);
  }

  function commitMove(id: string, move: Move): void {
    const issue = dividerMoveRejection(project, catalog, design.diagnostics, move.commands);
    if (issue) {
      const message =
        'diagnostic' in issue
          ? formatBuildDiagnostic(issue.diagnostic.key, issue.diagnostic.params)
          : editRefusalMessage(issue.refusal);
      setRejectedMove({ project, id, message });
      return;
    }
    setRejectedMove(null);
    dispatchMany(move.commands);
  }

  function stopDrag(event: PointerEvent<SVGRectElement>, divider: InteriorDivider, commit: boolean) {
    if (drag.current?.pointerId !== event.pointerId) return;
    const move = commit ? pointerMove(event, divider) : undefined;
    drag.current = null;
    setDraft(null);
    if (move) commitMove(divider.id, move);
  }

  function focusPosition(divider: InteriorDivider) {
    onSelect({ kind: 'divider', id: divider.id });
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }

  function onDividerKey(event: KeyboardEvent<SVGRectElement>, divider: InteriorDivider, target: MoveTarget) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      focusPosition(divider);
      return;
    }
    if (event.key === 'Escape' && drag.current) {
      drag.current = null;
      setDraft(null);
      return;
    }
    const increase = divider.axis === 'x' ? 'ArrowRight' : 'ArrowUp';
    const decrease = divider.axis === 'x' ? 'ArrowLeft' : 'ArrowDown';
    if (event.key !== increase && event.key !== decrease) return;
    event.preventDefault();
    const direction = event.key === increase ? 1 : -1;
    const move = moveDivider(target, target.position + direction * (event.shiftKey ? 32 : 1));
    if (move) commitMove(divider.id, move);
  }

  return (
    <>
      {focused && (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
          <span className="text-muted-foreground text-xs">Zbliżenie</span>
          <Button type="button" size="sm" variant="outline" onClick={onClearFocus}>
            Całe wnętrze
          </Button>
        </div>
      )}
      <div className="interior-frame min-h-0 flex-1 px-4 py-3">
        <svg
          ref={svgRef}
          aria-label="Schemat komór"
          className="interior-svg"
          viewBox={`${zoomX - margin} ${zoomY - margin} ${zoomWidth + 2 * margin} ${zoomHeight + 2 * margin}`}
        >
          <defs>
            <pattern id={hatchId} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <path d="M 0 0 V 16" className="interior-hatch" />
            </pattern>
          </defs>
          <rect {...outline} className="interior-outline" />
          {layout.nodes
            .filter(({ kind }) => kind === 'cell')
            .map(({ id, bounds }, index) => (
              // biome-ignore lint/a11y/useSemanticElements: Komora jest prostokątem SVG z obsługą klawiatury.
              <rect
                key={id}
                {...frame(bounds)}
                className="interior-cell"
                role="button"
                tabIndex={0}
                aria-pressed={selection?.kind === 'cell' && selection.id === id}
                data-highlighted={highlightedNodes?.has(id)}
                aria-label={`Komora ${index + 1} · ${activeModule?.code} · ${formatMm(bounds.max.x - bounds.min.x)} × ${formatMm(bounds.max.y - bounds.min.y)}`}
                onClick={() => onSelect({ kind: 'cell', id })}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  onSelect({ kind: 'cell', id });
                }}
              />
            ))}
          {front?.leaves.slice(1).map((leaf, index) => {
            const previous = front.leaves[index];
            if (!previous || previous.x1 <= leaf.x0) return null;
            return (
              <rect
                key={leaf.x0}
                x={leaf.x0}
                y={outline.y}
                width={previous.x1 - leaf.x0}
                height={outline.height}
                fill={`url(#${hatchId})`}
                pointerEvents="none"
              />
            );
          })}
          {overlaps.map((x) => (
            <line key={x} x1={x} x2={x} y1={outline.y} y2={outline.y + outline.height} className="interior-guide" />
          ))}
          {design.panels
            .filter((panel) => drawerFronts.has(panel.key))
            .map((panel) => (
              <rect
                key={panel.key}
                aria-label={`Czoło szuflady ${design.partLabels[panel.key]}`}
                {...frame(panelWorldBox(panel.placement, panel))}
                className="interior-drawer"
                data-highlighted={highlightedParts?.has(panel.key)}
              />
            ))}
          {(layout.accessories ?? []).map((a) => (
            <g key={a.key} aria-label={catalog.item(a.itemId)?.name} pointerEvents="none">
              {accessoryShape(a).map((shape) => {
                const { min, max } = accessoryFrontRect(shape);
                return (
                  <rect
                    key={`${shape.centre.x}/${shape.centre.y}/${shape.centre.z}`}
                    x={min.x}
                    y={-max.y}
                    width={max.x - min.x}
                    height={max.y - min.y}
                    className="interior-rail"
                  />
                );
              })}
            </g>
          ))}
          {layout.drawers.flatMap(
            (d) =>
              d.metal?.profiles
                .filter((p) => p.role === 'front' || p.role === 'frontBracket')
                .map((p) => (
                  <rect
                    key={p.key}
                    aria-label={p.role === 'front' ? `Czoło szuflady ${design.partLabels[p.key]}` : undefined}
                    {...frame(p.bounds)}
                    className="interior-drawer"
                    data-highlighted={highlightedParts?.has(p.parent)}
                  />
                )) ?? [],
          )}
          {layout.rails.map(({ key, from, to, height }) => (
            <rect
              key={key}
              x={from.x}
              y={-from.y - height / 2}
              width={to.x - from.x}
              height={height}
              className="interior-rail"
              data-highlighted={highlightedParts?.has(key)}
            />
          ))}
          {layout.hinged?.map((leaf) => {
            const { x, y, width, height } = frame(leaf.bounds);
            const edge = leaf.side === 'L' ? x : x + width;
            const opposite = leaf.side === 'L' ? x + width : x;
            return (
              <g
                key={leaf.key}
                aria-label={`Front uchylny ${design.partLabels[leaf.key]}`}
                pointerEvents="none"
                fill="none"
                stroke="currentColor"
                opacity={0.65}
              >
                <rect x={x} y={y} width={width} height={height} strokeWidth={2} />
                <path
                  d={`M${opposite} ${y} L${edge} ${y + height / 2} L${opposite} ${y + height}`}
                  strokeDasharray="12 10"
                  strokeWidth={2}
                />
                {leaf.hinges.map((level) => (
                  <circle key={level} cx={edge} cy={-level} r={5} fill="currentColor" />
                ))}
              </g>
            );
          })}
          {layout.dividers.map((divider) => {
            const { id, partKey, axis, bounds } = divider;
            const { x, y, width, height } = frame(bounds);
            const target = selectedDivider?.id === id ? selectedTarget : targetFor(divider);
            const selected = selection?.kind === 'divider' && selection.id === id;
            const label =
              (partKey && design.partLabels[partKey]) || (axis === 'x' ? 'Przegroda pionowa' : 'Półka pozioma');
            const offset = draft?.id === id ? draft.move.position - dividerCentre(divider) : 0;
            const workingWidth = Math.max(width, 1);
            const workingHeight = Math.max(height, 1);
            return (
              <g key={id}>
                <rect
                  x={x + (axis === 'x' ? offset : 0)}
                  y={y - (axis === 'y' ? offset : 0)}
                  width={workingWidth}
                  height={workingHeight}
                  className="interior-divider"
                  data-selected={selected}
                  data-alert={partKey && shelfAlerts.has(partKey)}
                  data-highlighted={partKey && highlightedParts?.has(partKey)}
                />
                {/* biome-ignore lint/a11y/noStaticElementInteractions: Dzielnik ma rolę interaktywnego suwaka SVG. */}
                {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: Atrybuty zakresu pojawiają się tylko przy roli slider. */}
                <rect
                  x={x + (axis === 'x' ? offset : 0)}
                  y={y - (axis === 'y' ? offset : 0)}
                  width={workingWidth}
                  height={workingHeight}
                  role={target ? 'slider' : 'button'}
                  tabIndex={0}
                  aria-label={label}
                  aria-orientation={target ? (axis === 'x' ? 'horizontal' : 'vertical') : undefined}
                  aria-valuemin={target && target.min - target.origin}
                  aria-valuemax={target && target.max - target.origin}
                  aria-valuenow={target && target.position + offset - target.origin}
                  aria-valuetext={target && formatMm(target.position + offset - target.origin, 2)}
                  className={`interior-handle ${axis === 'x' ? 'interior-handle-x' : 'interior-handle-y'}`}
                  onFocus={() => onSelect({ kind: 'divider', id })}
                  onClick={() => onSelect({ kind: 'divider', id })}
                  onKeyDown={(event) => {
                    if (target) onDividerKey(event, divider, target);
                    else if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
                  }}
                  onDoubleClick={() => focusPosition(divider)}
                  onPointerDown={(event) => startDrag(event, divider)}
                  onPointerMove={(event) => {
                    if (drag.current?.pointerId !== event.pointerId) return;
                    const move = pointerMove(event, divider);
                    setDraft(move ? { id, move } : null);
                  }}
                  onPointerUp={(event) => stopDrag(event, divider, true)}
                  onPointerCancel={(event) => stopDrag(event, divider, false)}
                  onLostPointerCapture={(event) => stopDrag(event, divider, false)}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-t px-4 py-2">
        {selectedDivider && selectedTarget ? (
          <>
            <DividerPosition
              key={selectedDivider.id}
              value={selectedTarget.position - selectedTarget.origin}
              min={selectedTarget.min - selectedTarget.origin}
              max={selectedTarget.max - selectedTarget.origin}
              axis={selectedDivider.axis}
              inputRef={inputRef}
              onCommit={(value) => {
                const position = value + selectedTarget.origin;
                if (Math.abs(position - selectedTarget.position) < EPS) {
                  setRejectedMove(null);
                  return true;
                }
                const move = moveDivider(selectedTarget, position);
                if (!move) return false;
                commitMove(selectedDivider.id, move);
                return true;
              }}
            />
            {selectedTarget.guides.map((guide) => (
              <Button
                key={guide.index}
                type="button"
                size="sm"
                variant="outline"
                aria-pressed={selectedTarget.split.dividers[selectedTarget.index]?.anchor?.index === guide.index}
                onClick={() => {
                  const move = moveDivider(selectedTarget, guide.position, guide.index);
                  if (move) commitMove(selectedDivider.id, move);
                }}
              >
                Przypnij do zakładki {guide.index + 1}
              </Button>
            ))}
            <p className="text-muted-foreground text-xs">
              {draft
                ? `${formatMm(draft.move.before)} / ${formatMm(draft.move.after)}`
                : 'Strzałki 1 mm · Shift 32 mm · Alt bez przyciągania'}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground text-xs">
            {formatMm(outline.width)} × {formatMm(outline.height)} w świetle
            {overlaps.length > 0 && ' · Linie przerywane wyznaczają zakładki drzwi'}
          </p>
        )}
        {rejectedMove?.project === project && rejectedMove.id === selectedDivider?.id && (
          <p role="alert" className="basis-full text-destructive text-xs">
            Nie można przesunąć dzielnika. {rejectedMove.message}
          </p>
        )}
      </div>
    </>
  );
}
