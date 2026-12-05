import { Check, Search } from 'lucide-react';
import { useState } from 'react';
import { matchesSlidingFillingBoard } from '@/core/catalog/slidingFilling';
import type { Board, Catalog, EdgeBand } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import type { Panel } from '@/core/engine/types';
import type { FurnitureUnit, PartOverride } from '@/core/model/schema';
import { approxEq } from '@/core/numeric/tolerance';
import { formatMm } from '@/i18n/pl';
import { boardAppearance } from '@/render/scene/boardAppearance';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import { fieldClass } from './NumberField';

type MaterialRole = 'carcass' | 'shelves' | 'fronts' | 'back' | 'drawerBox';

const ROLES: Readonly<Record<MaterialRole, string>> = {
  carcass: 'Korpus',
  shelves: 'Półki',
  drawerBox: 'Skrzynki szuflad',
  fronts: 'Fronty i wypełnienia drzwi',
  back: 'Plecy',
};

const BOARD_KINDS: Readonly<Record<Board['kind'], string>> = {
  chipboard: 'Płyta wiórowa',
  mdf: 'MDF',
  hdf: 'HDF',
  plywood: 'Sklejka',
};

interface MaterialsFormProps {
  unit: FurnitureUnit;
  catalog: Catalog;
  dispatch: (command: EditCommand) => void;
}

interface PanelMaterialFormProps extends MaterialsFormProps {
  panel: Panel;
}

function matchesRole(board: Board, role: MaterialRole, unit: FurnitureUnit, catalog: Catalog): boolean {
  if (role === 'back') return board.kind === 'hdf';
  if (role === 'shelves') return board.kind !== 'hdf' && board.E !== undefined;
  if (role === 'carcass' || role === 'drawerBox') return board.kind !== 'hdf';
  return (
    (board.kind === 'chipboard' || board.kind === 'mdf') &&
    unit.fronts.every((front) => {
      if (front.kind !== 'sliding') return true;
      const system = catalog.slidingSystem(front.systemId);
      return (
        system === undefined ||
        (system.boardThicknesses ?? [system.fillingT]).some((t) => matchesSlidingFillingBoard(board, t))
      );
    })
  );
}

function matchingBand(board: Board, band: EdgeBand): boolean {
  const match = board.decorCode === undefined ? band.decor === board.decor : band.decorCode === board.decorCode;
  return match && band.w >= board.tAct;
}

function normalise(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('ł', 'l')
    .replace(/[-_\s]+/g, '');
}

function boardTitle(board: Board): string {
  const identified = board.decorCode
    ? [board.decorCode, formatMm(board.tNom), board.decor]
    : [board.decor, formatMm(board.tNom)];
  return identified.join(' · ');
}

function bandTitle(band: EdgeBand): string {
  return `${band.decorCode ?? band.decor} · ${band.w} × ${formatMm(band.t)}`;
}

function BoardSwatch({ board }: { board: Board }) {
  const { color, swatchTexture } = boardAppearance(board);
  return (
    <span
      className="size-12 shrink-0 rounded-md border bg-cover bg-center"
      style={{
        backgroundColor: color,
        ...(swatchTexture && { backgroundImage: `url("${import.meta.env.BASE_URL}${swatchTexture}")` }),
      }}
      aria-hidden="true"
    />
  );
}

export function MaterialsForm({ unit, catalog, dispatch }: MaterialsFormProps) {
  const [role, setRole] = useState<MaterialRole>('carcass');
  const [query, setQuery] = useState('');
  const [maker, setMaker] = useState('');
  const [kind, setKind] = useState('');
  const [thickness, setThickness] = useState('');
  const [withBand, setWithBand] = useState(false);
  const boards = catalog.data.boards.filter((board) => matchesRole(board, role, unit, catalog));
  const edgeBands = catalog.data.edgeBands;
  const makers = [...new Set(catalog.data.boards.map((board) => board.maker))].sort();
  const kinds = [...new Set(catalog.data.boards.map((board) => board.kind))];
  const thicknesses = [...new Set(catalog.data.boards.map((board) => board.tNom))].sort((a, b) => a - b);
  const selectedId = unit.materials[role] ?? unit.materials.carcass;
  const selected = catalog.board(selectedId);
  const selectedSource = selected?.sources[0];
  const frontRole = role === 'fronts';
  const supportsInheritance = frontRole || role === 'shelves';
  const inherits = supportsInheritance && unit.materials[role] === undefined;
  const carcassBoard = catalog.board(unit.materials.carcass);
  const canInherit = supportsInheritance && carcassBoard && matchesRole(carcassBoard, role, unit, catalog);
  const edgeKey = frontRole ? 'edgeThick' : 'edgeThin';
  const edgeId = unit.materials[edgeKey];
  const matchingEdges = selected ? edgeBands.filter((band) => matchingBand(selected, band)) : [];
  const search = normalise(query);
  const filterCount = [maker, kind, thickness, withBand].filter(Boolean).length;
  const matches = boards.filter(
    (board) =>
      (!maker || board.maker === maker) &&
      (!kind || board.kind === kind) &&
      (!thickness || board.tNom === Number(thickness)) &&
      (!withBand || edgeBands.some((band) => matchingBand(board, band))) &&
      [board.id, board.decorCode, board.name, board.decor, board.maker, board.productLine]
        .filter((term) => term !== undefined)
        .some((term) => normalise(term).includes(search)),
  );

  function chooseBoard(boardId: string) {
    const { materials } = unit;
    const updated = { ...materials, [role]: boardId };
    if (role === 'carcass' && materials.fronts === undefined) {
      const next = catalog.board(boardId);
      if (
        carcassBoard &&
        next &&
        matchesRole(carcassBoard, 'fronts', unit, catalog) &&
        !matchesRole(next, 'fronts', unit, catalog)
      ) {
        // Grubsza płyta korpusu nie zastępuje odziedziczonego materiału skrzydeł, jeśli nie pasuje do systemu.
        updated.fronts = carcassBoard.id;
      }
    }
    dispatch({ type: 'setMaterials', unitId: unit.id, materials: updated });
  }

  function inheritBoard() {
    const updated = { ...unit.materials };
    delete updated[role];
    dispatch({ type: 'setMaterials', unitId: unit.id, materials: updated });
  }

  return (
    <div className="grid gap-4">
      <label className="grid gap-1 font-medium text-sm">
        Elementy
        <select
          className={fieldClass}
          value={role}
          onChange={(event) => setRole(event.currentTarget.value as MaterialRole)}
        >
          {(Object.keys(ROLES) as MaterialRole[]).map((value) => (
            <option key={value} value={value}>
              {ROLES[value]}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <div className="grid gap-2 rounded-lg border bg-muted/50 p-2.5">
          <div className="flex items-center gap-2.5">
            <BoardSwatch board={selected} />
            <div className="grid min-w-0 gap-0.5">
              <p className="text-muted-foreground text-xs">{inherits ? 'Jak w korpusie' : 'Wybrany materiał'}</p>
              <p className="wrap-anywhere font-semibold text-sm">{boardTitle(selected)}</p>
            </div>
          </div>
          {canInherit && !inherits && (
            <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={inheritBoard}>
              Użyj materiału korpusu
            </Button>
          )}
          {frontRole && !canInherit && (
            <p className="text-muted-foreground text-xs">
              Płyta korpusu nie pasuje do systemu frontów. Wybierz płytę z listy poniżej.
            </p>
          )}
        </div>
      )}
      <label className="relative grid gap-1 font-medium text-sm">
        Szukaj dekoru
        <span className="relative">
          <Search
            className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            className={cn(fieldClass, 'ps-8')}
            type="search"
            placeholder="Kod, nazwa lub producent"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </span>
      </label>
      <details className="rounded-md border">
        <summary className="cursor-pointer rounded-md px-2.5 py-2 font-medium text-sm hover:bg-muted/50 focus-visible:outline-2">
          {filterCount ? `Filtry (${filterCount})` : 'Filtry'}
        </summary>
        <div className="grid gap-2.5 px-2.5 pb-2.5">
          <label className="grid gap-1 text-sm">
            Producent
            <select className={fieldClass} value={maker} onChange={(event) => setMaker(event.currentTarget.value)}>
              <option value="">Wszyscy</option>
              {makers.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Typ płyty
            <select className={fieldClass} value={kind} onChange={(event) => setKind(event.currentTarget.value)}>
              <option value="">Wszystkie</option>
              {kinds.map((value) => (
                <option key={value} value={value}>
                  {BOARD_KINDS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Grubość nominalna
            <select
              className={fieldClass}
              value={thickness}
              onChange={(event) => setThickness(event.currentTarget.value)}
            >
              <option value="">Wszystkie</option>
              {thicknesses.map((value) => (
                <option key={value} value={value}>
                  {formatMm(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-8 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={withBand}
              onChange={(event) => setWithBand(event.currentTarget.checked)}
            />
            Z dopasowanym obrzeżem
          </label>
        </div>
      </details>

      <fieldset className="grid min-w-0 gap-1.5">
        <legend className="sr-only">Dostępne dekory</legend>
        {matches.map((board) => (
          <button
            key={board.id}
            type="button"
            aria-pressed={selectedId === board.id}
            className={cn(
              'flex min-h-14 min-w-0 items-center gap-2.5 rounded-lg border p-2 text-left hover:bg-accent focus-visible:outline-2',
              selectedId === board.id && 'border-primary/45 bg-secondary',
            )}
            onClick={() => {
              if (unit.materials[role] !== board.id) chooseBoard(board.id);
            }}
          >
            <BoardSwatch board={board} />
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="wrap-anywhere font-medium text-sm">{board.decor}</span>
              <span className="wrap-anywhere text-muted-foreground text-xs">
                {[board.maker, board.productLine, board.decorCode, formatMm(board.tNom), board.grain ? 'słoje' : null]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            {selectedId === board.id && <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />}
          </button>
        ))}
        {matches.length === 0 && (
          <div className="grid gap-2">
            <p className="text-muted-foreground text-sm" role="status">
              Brak dekorów zgodnych z wybranymi filtrami.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery('');
                setMaker('');
                setKind('');
                setThickness('');
                setWithBand(false);
              }}
            >
              Wyczyść filtry
            </Button>
          </div>
        )}
        <p className="text-muted-foreground text-xs">Kolor i struktura dekoru na ekranie są orientacyjne.</p>
        {selected?.verified === false && selected.remarks && (
          <div className="grid gap-1 rounded-md border p-2 text-xs">
            <p className="font-medium">Do potwierdzenia</p>
            <p>{selected.remarks}</p>
            {selectedSource && (
              <a className="w-fit text-primary underline" href={selectedSource.url} target="_blank" rel="noreferrer">
                Źródło danych o płycie
              </a>
            )}
          </div>
        )}
      </fieldset>

      <fieldset className="grid gap-2 border-t pt-3">
        <legend className="pr-1 font-semibold text-sm">Obrzeża</legend>
        <label className="grid gap-1 text-sm">
          {frontRole ? 'Obrzeże frontów' : 'Obrzeże korpusu i półek'}
          <select
            className={fieldClass}
            value={edgeId ?? ''}
            onChange={(event) => {
              const { value } = event.currentTarget;
              const materials = { ...unit.materials };
              if (frontRole && !value) delete materials.edgeThick;
              else materials[edgeKey] = value;
              dispatch({ type: 'setMaterials', unitId: unit.id, materials });
            }}
          >
            {frontRole && <option value="">Jak w korpusie</option>}
            {edgeId && !catalog.edgeBand(edgeId) && <option value={edgeId}>{edgeId}</option>}
            {matchingEdges.length > 0 && (
              <optgroup label="Pasują do dekoru">
                {matchingEdges.map((band) => (
                  <option key={band.id} value={band.id}>
                    {bandTitle(band)}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={matchingEdges.length ? 'Pozostałe obrzeża' : 'Obrzeża katalogowe'}>
              {edgeBands
                .filter((band) => !matchingEdges.includes(band))
                .map((band) => (
                  <option key={band.id} value={band.id}>
                    {bandTitle(band)}
                  </option>
                ))}
            </optgroup>
          </select>
        </label>
        {frontRole && <p className="text-muted-foreground text-xs">Dotyczy drzwi uchylnych i frontów szuflad.</p>}
        {selected && (role === 'carcass' || role === 'shelves') && (
          <p className="text-muted-foreground text-xs">
            {matchingEdges.length
              ? 'Obrzeże wybierasz niezależnie od dekoru płyty.'
              : 'Brak dopasowanego obrzeża tego dekoru. Wybierz dostępne obrzeże z listy.'}
          </p>
        )}
      </fieldset>
    </div>
  );
}

function panelRole(role: Panel['role']): MaterialRole {
  switch (role) {
    case 'back':
    case 'drawerBottom':
      return 'back';
    case 'drawerLeft':
    case 'drawerRight':
    case 'drawerFront':
    case 'drawerBack':
      return 'drawerBox';
    case 'fixedShelf':
    case 'adjShelf':
      return 'shelves';
    case 'drawerFacade':
    case 'slidingFilling':
    case 'hingedLeft':
    case 'hingedRight':
      return 'fronts';
    default:
      return 'carcass';
  }
}

export function PanelMaterialForm({ unit, panel, catalog, dispatch }: PanelMaterialFormProps) {
  const role = panel.role === 'drawerBottom' && panel.unbanded ? 'drawerBox' : panelRole(panel.role);
  const override = unit.overrides?.[panel.key];
  const sharedGeometry =
    panel.role === 'drawerFacade' ||
    role === 'back' ||
    role === 'drawerBox' ||
    (role === 'carcass' && panel.role !== 'partition');
  const boards = catalog.data.boards.filter(
    (board) =>
      matchesRole(board, role, unit, catalog) &&
      (!panel.unbanded || board.kind === 'chipboard') &&
      (!sharedGeometry || approxEq(board.tAct, panel.t)),
  );

  function update(patch: { boardId: string } | { grain: string }) {
    const next: PartOverride = { ...override };
    if ('boardId' in patch) {
      if (patch.boardId) next.boardId = patch.boardId;
      else delete next.boardId;
    } else if (patch.grain === '') {
      delete next.grain;
    } else {
      next.grain = patch.grain === 'along';
    }
    dispatch({
      type: 'setPartOverride',
      unitId: unit.id,
      partKey: panel.key,
      override: Object.keys(next).length ? next : null,
    });
  }

  return (
    <fieldset className="grid gap-3 border-t pt-3">
      <legend className="pr-1 font-semibold text-sm">Materiał i słoje formatki</legend>
      <label className="grid gap-1 text-sm">
        Materiał formatki
        <select
          className={fieldClass}
          value={override?.boardId ?? ''}
          onChange={(event) => update({ boardId: event.currentTarget.value })}
        >
          <option value="">Dziedzicz materiał</option>
          {override?.boardId && !boards.some(({ id }) => id === override.boardId) && (
            <option value={override.boardId}>{catalog.board(override.boardId)?.name ?? override.boardId}</option>
          )}
          {boards.map((board) => (
            <option key={board.id} value={board.id}>
              {boardTitle(board)}
            </option>
          ))}
        </select>
      </label>
      {sharedGeometry && (
        <p className="text-muted-foreground text-xs">
          {panel.unbanded
            ? 'System TANDEMBOX wymaga płyty wiórowej 16 mm na dno i tył.'
            : `Aby zmienić grubość, wybierz materiał dla roli „${ROLES[role]}”.`}
        </p>
      )}
      <label className="grid gap-1 text-sm">
        Kierunek słojów przy cięciu
        <select
          className={fieldClass}
          value={override?.grain === undefined ? '' : override.grain ? 'along' : 'any'}
          onChange={(event) => update({ grain: event.currentTarget.value })}
        >
          <option value="">Zgodnie z płytą</option>
          <option value="along">Wzdłuż długości formatki</option>
          <option value="any">Bez znaczenia</option>
        </select>
      </label>
    </fieldset>
  );
}
