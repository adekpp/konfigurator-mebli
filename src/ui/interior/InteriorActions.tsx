import { lazy, Suspense, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import { sizesForExtents } from '@/core/edit/dividerMove';
import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { findNode } from '@/core/model/traverse';
import { activeDiagnostics } from '@/core/validation/acceptance';
import { formatMm } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from '@/ui/forms/NumberField';
import type { EditorSelection } from '@/ui/selection';
import { RailForm } from './RailForm';

const DrawerForm = lazy(() => import('./DrawerForm'));
const HingedFrontForm = lazy(() => import('./HingedFrontForm'));
const AccessoryForm = lazy(() => import('./AccessoryForm'));

const SPLIT_COUNTS = Array.from({ length: 9 }, (_, i) => i + 2);

interface InteriorActionsProps {
  readonly project: Project;
  readonly catalog: Catalog;
  readonly design: BuildResult;
  readonly selection: EditorSelection | null;
  readonly dispatch: (command: EditCommand) => void;
  readonly onSelect: (selection: EditorSelection | null) => void;
}

export function InteriorActions({ project, catalog, design, selection, dispatch, onSelect }: InteriorActionsProps) {
  const [count, setCount] = useState(2);
  if (selection?.kind === 'hingedFront') {
    return (
      <div className="grid gap-3">
        <Suspense fallback={<p role="status">Wczytywanie ustawień drzwi…</p>}>
          <HingedFrontForm
            key={selection.id}
            nodeId={selection.id}
            project={project}
            design={design}
            catalog={catalog}
            dispatch={dispatch}
            focusOnMount
          />
        </Suspense>
        <Button type="button" size="sm" variant="ghost" onClick={() => onSelect(null)}>
          Odznacz drzwi
        </Button>
      </div>
    );
  }
  if (selection?.kind === 'divider') {
    const divider = design.interiors.flatMap(({ dividers }) => dividers).find(({ id }) => id === selection.id);
    const node = divider && findNode(project, divider.nodeId)?.node;
    if (divider && node?.kind === 'split') {
      const index = node.dividers.findIndex(({ id }) => id === divider.id);
      return (
        <div className="grid gap-3">
          <p className="text-sm">{divider.partKey ? design.partLabels[divider.partKey] : 'Podział wirtualny'}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => dispatch({ type: 'removeDivider', nodeId: node.id, index })}
          >
            Scal sąsiednie komory
          </Button>
        </div>
      );
    }
  }
  const id = selection?.kind === 'cell' ? selection.id : undefined;
  const location = id ? findNode(project, id) : undefined;
  const cell = location?.node;
  const layout = design.interiors.find(({ nodes }) => nodes.some((node) => node.id === id));
  const bounds = layout?.nodes.find((node) => node.id === id)?.bounds;
  if (cell?.kind !== 'cell' || !bounds) {
    return <p className="text-muted-foreground text-sm">Zaznacz komorę lub dzielnik na rysunku wnętrza.</p>;
  }
  const rail = cell.insert?.kind === 'rail' ? cell.insert : undefined;
  const placedRails = layout?.rails.filter(({ cellId }) => cellId === cell.id) ?? [];
  const railPartKeys = new Set(placedRails.map(({ key }) => key));
  const railDiagnostics = rail
    ? activeDiagnostics(project, design.diagnostics).filter(
        ({ key, targets, severity }) =>
          severity !== 'info' &&
          (key.startsWith('rail.') ||
            key.startsWith('hanging.') ||
            key.startsWith('layout.rail') ||
            key.startsWith('layout.missingRail')) &&
          (targets.nodes?.includes(cell.id) || targets.parts?.some((part) => railPartKeys.has(part))),
      )
    : [];
  const parent = location?.parent ?? null;
  const index = parent?.children.findIndex((child) => child.id === id) ?? -1;
  const size = parent?.sizes[index];
  const fixed = size && 'mm' in size;
  // Każdy odcinek między kotwami potrzebuje komórki, która wypełni pozostałe miejsce.
  const overlapCount = design.sliding.find(({ tierId }) => tierId === layout?.tierId)?.overlapCentres.length ?? 0;
  const isAnchored = (i: number) => (parent?.dividers[i]?.anchor?.index ?? overlapCount) < overlapCount;
  let first = index;
  let last = index;
  while (first > 0 && !isAnchored(first - 1)) first--;
  while (parent && last < parent.dividers.length && !isAnchored(last)) last++;
  const otherFlexibleCells = parent?.sizes.some(
    (other, i) => i >= first && i <= last && i !== index && 'flex' in other,
  );
  const materials = location && project.units[location.unitIndex]?.materials;
  const canSplit = (axis: 'x' | 'y', boardId: string | undefined) => {
    const board = boardId && catalog.board(boardId);
    const usable = bounds.max[axis] - bounds.min[axis];
    return Boolean(board && usable >= board.tAct * (count - 1) + project.cuttingService.precision * count);
  };
  const canPartition = canSplit('x', materials?.carcass);
  const canShelve = canSplit('y', materials?.shelves ?? materials?.carcass);
  const split = (axis: 'x' | 'y', dividerKind: 'partition' | 'fixedShelf' | 'adjShelf') =>
    dispatch({ type: 'splitCell', nodeId: cell.id, axis, count, dividerKind });
  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">
        {formatMm(bounds.max.x - bounds.min.x)} × {formatMm(bounds.max.y - bounds.min.y)}
      </p>
      {parent && size && (fixed || otherFlexibleCells) && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(fixed)}
            onChange={(event) => {
              const next = event.currentTarget.checked
                ? { mm: bounds.max[parent.axis] - bounds.min[parent.axis] }
                : { flex: 1 };
              const lengths = parent.children.map(({ id }) => {
                const child = layout?.nodes.find((node) => node.id === id)?.bounds;
                return child ? child.max[parent.axis] - child.min[parent.axis] : 0;
              });
              const modes = parent.sizes.map((s, i) => (i === index ? next : s));
              dispatch({
                type: 'setSplitSizes',
                nodeId: parent.id,
                sizes: sizesForExtents(modes, lengths, first, last),
              });
            }}
          />
          {parent.axis === 'x' ? 'Zachowaj szerokość komory' : 'Zachowaj wysokość komory'}
        </label>
      )}
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium text-sm">Podziel komorę</legend>
        <label className="grid gap-1 text-sm">
          Liczba części
          <select
            className={fieldClass}
            value={count}
            onChange={(event) => setCount(Number(event.currentTarget.value))}
          >
            {SPLIT_COUNTS.map((count) => (
              <option key={count}>{count}</option>
            ))}
          </select>
        </label>
        <Button type="button" variant="outline" disabled={!canPartition} onClick={() => split('x', 'partition')}>
          Przegrody pionowe
        </Button>
        <Button type="button" variant="outline" disabled={!canShelve} onClick={() => split('y', 'fixedShelf')}>
          Półki stałe
        </Button>
        <Button type="button" variant="outline" disabled={!canShelve} onClick={() => split('y', 'adjShelf')}>
          Półki ruchome
        </Button>
        {(!canPartition || !canShelve) && (
          <p className="text-muted-foreground text-xs">Mniejsza liczba części może zmieścić się w komorze.</p>
        )}
      </fieldset>
      {(!cell.insert || rail) && (
        <RailForm
          key={cell.id}
          rail={rail}
          placed={placedRails}
          diagnostics={railDiagnostics}
          cellId={cell.id}
          bounds={bounds}
          catalog={catalog}
          dispatch={dispatch}
        />
      )}
      {(!cell.insert || cell.insert.kind === 'drawers') && (
        <Suspense fallback={<p className="text-muted-foreground text-xs">Wczytywanie ustawień szuflad…</p>}>
          <DrawerForm
            cellId={cell.id}
            insert={cell.insert}
            drawers={layout?.drawers.filter((drawer) => drawer.cellId === cell.id) ?? []}
            diagnostics={design.diagnostics.filter(
              (issue) => issue.ruleId.startsWith('drawer.') && issue.targets.nodes?.includes(cell.id),
            )}
            catalog={catalog}
            dispatch={dispatch}
          />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <HingedFrontForm
          key={cell.id}
          nodeId={cell.id}
          project={project}
          design={design}
          catalog={catalog}
          dispatch={dispatch}
        />
      </Suspense>
      {(!cell.insert || (cell.insert.kind !== 'rail' && cell.insert.kind !== 'drawers')) && (
        <Suspense fallback={<p role="status">Wczytywanie wyposażenia…</p>}>
          <AccessoryForm
            cellId={cell.id}
            insert={cell.insert}
            height={bounds.max.y - bounds.min.y}
            catalog={catalog}
            dispatch={dispatch}
            placement={layout?.accessories?.find((a) => a.cellId === cell.id)}
            issues={design.diagnostics.filter(
              (i) => i.ruleId.startsWith('accessory.') && i.targets.nodes?.includes(cell.id),
            )}
          />
        </Suspense>
      )}
      <Button type="button" size="sm" variant="ghost" onClick={() => onSelect(null)}>
        Odznacz komorę
      </Button>
    </div>
  );
}
