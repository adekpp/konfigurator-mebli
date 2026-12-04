import { type KeyboardEvent, type PointerEvent, useId, useMemo, useRef, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import {
  dividerCentre,
  dividerMoveRejection,
  dividerMoveTarget,
  moveDivider,
  snapDivider,
} from '@/core/edit/dividerMove';
import type { InteriorDivider } from '@/core/engine/layout/solve';
import type { BuildResult, InteriorLayout, PartKey } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { EPS } from '@/core/numeric/tolerance';
import { activeDiagnostics } from '@/core/validation/acceptance';
import { editRefusalMessage, formatBuildDiagnostic, formatMm, pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import type { ViewFocus } from '@/ui/diagnosticTargets';
import type { EditorModule } from '@/ui/modules';
import type { EditorSelection } from '@/ui/selection';
import { DividerPosition } from './DividerPosition';
import { InteriorFittings } from './InteriorFittings';
import { frontRect as frame, type InteriorModule, visibleInteriors } from './interiorModules';
import './interior-editor.css';

interface InteriorEditorProps {
  readonly activeModule: EditorModule | undefined;
  readonly modules: readonly EditorModule[];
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

export function InteriorEditor(props: InteriorEditorProps) {
  const { design, modules, activeModule } = props;
  const items = useMemo(
    () => visibleInteriors(design, modules, activeModule?.unit.id),
    [design, modules, activeModule?.unit.id],
  );
  if (!items.length) return <p className="m-auto p-4 text-muted-foreground text-sm">{pl.drawing.unavailable}</p>;
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Edytor wnętrza">
      <InteriorCanvas key={activeModule?.unit.id} {...props} items={items} />
    </section>
  );
}

type InteriorCanvasProps = InteriorEditorProps & { readonly items: readonly InteriorModule[] };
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
  items,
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
  const active = items.find((item) => item.layout.tierId === activeModule?.tier.id);
  const outlines = items.map((item) => frame(items.length > 1 ? item.bounds : item.opening));
  const minX = Math.min(...outlines.map((r) => r.x)),
    minY = Math.min(...outlines.map((r) => r.y));
  const fullWidth = Math.max(...outlines.map((r) => r.x + r.width)) - minX,
    fullHeight = Math.max(...outlines.map((r) => r.y + r.height)) - minY;
  const margin = Math.max(fullWidth, fullHeight) * 0.045;
  const focused =
    focus?.tierId && items.some((i) => i.layout.tierId === focus.tierId) ? frame(focus.bounds) : undefined;
  const zoomWidth = focused ? Math.max(focused.width, fullWidth * 0.24) : fullWidth;
  const zoomHeight = focused ? Math.max(focused.height, fullHeight * 0.2) : fullHeight;
  const zoomX = focused ? focused.x + (focused.width - zoomWidth) / 2 : minX;
  const zoomY = focused ? focused.y + (focused.height - zoomHeight) / 2 : minY;
  const shelfAlerts = new Set(
    activeDiagnostics(project, design.diagnostics).flatMap(({ ruleId, targets }) =>
      ruleId.startsWith('shelf.') ? (targets.parts ?? []) : [],
    ),
  );
  const selectedDivider =
    selection?.kind === 'divider' ? active?.layout.dividers.find(({ id }) => id === selection.id) : undefined;
  const targetFor = (item: InteriorModule, divider: InteriorDivider) =>
    dividerMoveTarget(project, item.layout, divider, item.overlaps);
  const selectedTarget = active && selectedDivider && targetFor(active, selectedDivider);

  function pointerAxis(event: PointerEvent<SVGRectElement>, axis: 'x' | 'y') {
    const matrix = svgRef.current?.getScreenCTM()?.inverse();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { position: axis === 'x' ? x : -y, tolerance: Math.hypot(matrix.a, matrix.b) * 7 };
  }

  function startDrag(event: PointerEvent<SVGRectElement>, item: InteriorModule, divider: InteriorDivider) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.focus();
    onSelect({ kind: 'divider', id: divider.id });
    const target = targetFor(item, divider);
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
      levels: levelsFor(item.layout, divider, target, catalog),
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
          {items.map((item) => {
            const { layout, front, code } = item;
            const outline = frame(item.opening);
            const shell = frame(item.bounds);
            const overlaps = item.overlaps;
            const labelSize = Math.min(margin * 0.68, shell.width / (item.label.length * 0.7 + 1), shell.height * 0.18);
            return (
              // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole lint/a11y/useSemanticElements: Element g grupuje kontrolki SVG, a Chromium potrzebuje jawnej roli grupy. HTML fieldset nie działa wewnątrz SVG.
              <g key={layout.tierId} data-tier-id={layout.tierId} role="group" aria-label={code}>
                {items.length > 1 && <rect {...shell} className="interior-carcass" data-active={active === item} />}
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
                      aria-label={`Komora ${index + 1} · ${code} · ${formatMm(bounds.max.x - bounds.min.x)} × ${formatMm(bounds.max.y - bounds.min.y)}`}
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
                  if (!previous) return null;
                  const left = Math.max(outline.x, leaf.x0),
                    right = Math.min(outline.x + outline.width, previous.x1);
                  if (right <= left) return null;
                  return (
                    <rect
                      key={leaf.x0}
                      x={left}
                      y={outline.y}
                      width={right - left}
                      height={outline.height}
                      fill={`url(#${hatchId})`}
                      pointerEvents="none"
                    />
                  );
                })}
                {overlaps.map((x) => (
                  <line
                    key={x}
                    x1={x}
                    x2={x}
                    y1={outline.y}
                    y2={outline.y + outline.height}
                    className="interior-guide"
                  />
                ))}
                <InteriorFittings
                  design={design}
                  layout={layout}
                  catalog={catalog}
                  highlightedParts={highlightedParts}
                />
                {layout.dividers.map((divider) => {
                  const { id, partKey, axis, bounds } = divider;
                  const { x, y, width, height } = frame(bounds);
                  const target = selectedDivider?.id === id ? selectedTarget : targetFor(item, divider);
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
                        onPointerDown={(event) => startDrag(event, item, divider)}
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
                {items.length > 1 && (
                  <g
                    transform={`translate(${shell.x + shell.width * 0.032} ${shell.y + labelSize * 0.45})`}
                    pointerEvents="none"
                    className="interior-module-label"
                    fontSize={labelSize}
                  >
                    <rect
                      x={-labelSize * 0.19}
                      y={0}
                      width={labelSize * (item.label.length * 0.64 + 0.4)}
                      height={labelSize * 1.25}
                      rx={labelSize * 0.12}
                    />
                    <text y={labelSize * 0.93}>{item.label}</text>
                  </g>
                )}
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
            {active && (
              <>
                {items.length > 1 && `${active.code} · `}
                {formatMm(active.opening.max.x - active.opening.min.x)} ×{' '}
                {formatMm(active.opening.max.y - active.opening.min.y)} w świetle
              </>
            )}
            {Boolean(active?.overlaps.length) && ' · Linie przerywane wyznaczają zakładki drzwi'}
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
