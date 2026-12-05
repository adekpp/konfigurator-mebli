import { useId, useState } from 'react';
import { matchesSlidingFillingBoard } from '@/core/catalog/slidingFilling';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import type { SlidingFrontLayout } from '@/core/engine/types';
import type { FurnitureUnit } from '@/core/model/schema';
import { formatMm, formatNumber, pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from './NumberField';
import { SlidingFillingsForm } from './SlidingFillingsForm';

const LEAF_COUNTS = [2, 3, 4, 5, 6, 7, 8] as const;

interface SlidingDoorsFormProps {
  unit: FurnitureUnit;
  tierId: string;
  catalog: Catalog;
  dispatch: (command: EditCommand) => void;
  layout?: SlidingFrontLayout | undefined;
}

export default function SlidingDoorsForm({ unit, tierId, catalog, dispatch, layout }: SlidingDoorsFormProps) {
  const copy = pl.configuration;
  const front = unit.fronts.find(
    (front) =>
      front.kind === 'sliding' && (unit.type === 'builtIn' ? front.mount === 'niche' : front.tierId === tierId),
  );
  const systems = catalog.data.slidingSystems;
  const firstSystem = systems[0];
  const [pickedIndex, pickLeaf] = useState(0);
  const fillingHintId = useId();

  if (front?.kind !== 'sliding') {
    return firstSystem ? (
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          dispatch({
            type: 'addSlidingFront',
            unitId: unit.id,
            tierId,
            front: { systemId: firstSystem.id, leafCount: 'auto', softClose: false },
          })
        }
      >
        {copy.addSliding}
      </Button>
    ) : (
      <p className="text-muted-foreground text-sm">{copy.noSlidingSystem}</p>
    );
  }

  const system = catalog.slidingSystem(front.systemId);
  const geometry = layout?.frontId === front.id ? layout : undefined;
  const documented = system?.maxDocumentedLeaves ?? LEAF_COUNTS.length + 1;
  const count = front.leafCount;
  const canChooseCount = (value: number) => value <= documented;
  const leafCount = geometry?.n ?? (count === 'auto' ? Math.max(front.leaves.length, 2) : count);
  const index = Math.min(pickedIndex, leafCount - 1);
  const leaf = geometry?.leaves[index];
  const partKey = leaf?.fillingKey;
  const storedOverride = partKey === undefined ? undefined : unit.overrides?.[partKey];
  const overriddenBoard = storedOverride?.boardId;
  const baseBoardId = front.leaves[index]?.fillings[0]?.materialId ?? unit.materials.fronts ?? unit.materials.carcass;
  const selectedBoardId = overriddenBoard ?? baseBoardId;
  const selectedBoardName = catalog.board(selectedBoardId)?.name ?? selectedBoardId;
  const boards = system
    ? catalog.data.boards.filter((board) => matchesSlidingFillingBoard(board, system.fillingT))
    : [];
  const isDocumentedCount = geometry === undefined || geometry.n <= documented;
  const segmented = (system?.maxFillingsPerLeaf ?? 1) > 1;
  const supportsSoftClose = system?.supportsSoftClose !== false;

  function chooseBoard(boardId: string) {
    if (partKey === undefined) return;
    const override = { ...storedOverride };
    if (boardId) override.boardId = boardId;
    else delete override.boardId;
    dispatch({
      type: 'setPartOverride',
      unitId: unit.id,
      partKey,
      override: Object.keys(override).length > 0 ? override : null,
    });
  }

  return (
    <div className="grid gap-4">
      <label className="grid gap-1 font-medium text-sm">
        System i profil uchwytu
        <select
          className={fieldClass}
          value={front.systemId}
          title={system?.name ?? front.systemId}
          onChange={(event) => {
            const systemId = event.currentTarget.value;
            dispatch({
              type: 'setSlidingFront',
              frontId: front.id,
              patch: {
                systemId,
                ...(catalog.slidingSystem(systemId)?.supportsSoftClose === false && { softClose: false }),
              },
            });
          }}
        >
          {!catalog.slidingSystem(front.systemId) && <option value={front.systemId}>{front.systemId}</option>}
          {systems.map((system) => (
            <option key={system.id} value={system.id}>
              {system.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 font-medium text-sm">
        {copy.leafCount}
        <select
          className={fieldClass}
          value={front.leafCount}
          onChange={(event) => {
            const value = event.currentTarget.value;
            dispatch({
              type: 'setSlidingFront',
              frontId: front.id,
              patch: { leafCount: value === 'auto' ? value : Number(value) },
            });
          }}
        >
          <option value="auto">
            {geometry && count === 'auto' ? `${copy.automatic} (${geometry.n})` : copy.automatic}
          </option>
          {typeof count === 'number' && !canChooseCount(count) && (
            <option value={count} disabled>
              {count} · poza instrukcją
            </option>
          )}
          {LEAF_COUNTS.filter(canChooseCount).map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </label>
      {!isDocumentedCount && (
        <p className="text-sm text-destructive">
          Instrukcja tego wariantu opisuje od 2 do {documented} skrzydeł. Zmień liczbę przed zamówieniem.
        </p>
      )}
      <label className="flex min-h-8 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={front.softClose}
          disabled={(segmented || !supportsSoftClose) && !front.softClose}
          onChange={(event) =>
            dispatch({ type: 'setSlidingFront', frontId: front.id, patch: { softClose: event.currentTarget.checked } })
          }
        />
        {copy.softClose}
        {segmented && ' (poza instrukcją RAMA/GAMA)'}
        {!supportsSoftClose && ' (ten wariant jest bez domykaczy)'}
      </label>
      {system && (
        <>
          <fieldset className="m-0 min-w-0 border-t pt-3">
            <legend className="pr-2 font-medium text-sm">Skrzydła</legend>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: leafCount }, (_, i) => i + 1).map((number) => (
                <Button
                  key={number}
                  type="button"
                  size="sm"
                  variant={index === number - 1 ? 'secondary' : 'outline'}
                  aria-label={`Skrzydło ${number}`}
                  aria-pressed={index === number - 1}
                  onClick={() => pickLeaf(number - 1)}
                >
                  {number}
                </Button>
              ))}
            </div>
          </fieldset>
          {segmented ? (
            <SlidingFillingsForm
              front={front}
              system={system}
              catalog={catalog}
              index={index}
              layout={geometry}
              unit={unit}
              dispatch={dispatch}
            />
          ) : (
            <>
              {(front.leaves[index]?.fillings.length ?? 0) > 1 ||
              front.leaves[index]?.fillings.some((f) => f.kind !== 'board') ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    dispatch({ type: 'setLeafFillings', frontId: front.id, leafIndex: index, fillings: [] })
                  }
                >
                  Przywróć jedną płytę Gemini
                </Button>
              ) : null}
              <div className="grid gap-1">
                <label className="grid gap-1 font-medium text-sm">
                  Materiał wypełnienia
                  <select
                    className={fieldClass}
                    value={overriddenBoard ?? ''}
                    disabled={partKey === undefined || boards.length === 0}
                    onChange={(event) => chooseBoard(event.currentTarget.value)}
                  >
                    <option value="">Materiał z projektu</option>
                    {overriddenBoard && !boards.some(({ id }) => id === overriddenBoard) && (
                      <option value={overriddenBoard} disabled>
                        Płyta niedostępna
                      </option>
                    )}
                    {boards.map(({ id, decor, decorCode }) => (
                      <option key={id} value={id}>
                        {decorCode ? `${decorCode} · ${decor}` : decor}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="wrap-anywhere text-muted-foreground text-xs">{selectedBoardName}</p>
              </div>
            </>
          )}
          {geometry && leaf && (
            <>
              <dl className="grid gap-1.5 text-sm tabular-nums">
                <div className="flex flex-wrap justify-between gap-x-2">
                  <dt className="text-muted-foreground">Skrzydło, szer. × wys.</dt>
                  <dd>
                    {formatNumber(geometry.leafW)} × {formatMm(geometry.leafH)}
                  </dd>
                </div>
                {!segmented && (
                  <div className="flex flex-wrap justify-between gap-x-2">
                    <dt className="text-muted-foreground">Formatka, dł. × szer.</dt>
                    <dd>
                      {formatNumber(geometry.filling.h)} × {formatMm(geometry.filling.w)}
                    </dd>
                  </div>
                )}
                <div className="flex flex-wrap justify-between gap-x-2">
                  <dt className="text-muted-foreground">{segmented ? 'Masa wypełnień' : 'Masa samej płyty'}</dt>
                  <dd
                    className={
                      leaf.fillingMassKg !== undefined && leaf.fillingMassKg > system.maxLeafKg
                        ? 'font-medium text-destructive'
                        : undefined
                    }
                  >
                    {leaf.fillingMassKg === undefined ? '—' : `ok. ${formatNumber(leaf.fillingMassKg)} kg`}
                  </dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2">
                  <dt className="text-muted-foreground">Limit z okuciami</dt>
                  <dd>{formatNumber(system.maxLeafKg)} kg</dd>
                </div>
              </dl>
              <details className="border-y py-2 text-sm">
                <summary className="cursor-pointer font-medium">Długości torów</summary>
                <dl className="mt-2 grid gap-2 text-muted-foreground tabular-nums">
                  {geometry.tracks.map((track) => (
                    <div key={track.itemId} className="flex flex-wrap justify-between gap-x-2">
                      <dt>{track.position === 'top' ? 'Tor górny' : 'Tor dolny'}</dt>
                      <dd>
                        {formatMm(track.length)}{' '}
                        {track.stockLength === undefined ? '· brak odcinka' : `z ${formatMm(track.stockLength)}`}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            </>
          )}
          {system.maxFillingsPerLeaf === 1 && (
            <div className="grid justify-items-start gap-1.5">
              <Button type="button" size="sm" variant="outline" aria-describedby={fillingHintId} disabled>
                Podziel wypełnienie
              </Button>
              <p id={fillingHintId} className="text-muted-foreground text-xs">
                Gemini ma jedną płytę na skrzydło. Podziały i lustra przewidziano dla systemu Laguna.
              </p>
            </div>
          )}
        </>
      )}
      <Button type="button" variant="outline" onClick={() => dispatch({ type: 'removeFront', frontId: front.id })}>
        Usuń drzwi z tego korpusu
      </Button>
    </div>
  );
}
