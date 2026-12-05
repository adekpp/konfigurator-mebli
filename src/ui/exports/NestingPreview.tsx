import { useState } from 'react';
import { formatMm, formatNumber } from '@/i18n/pl';
import type { MaterialLayout } from '@/nesting/materials';
import type { NestingSheet } from '@/nesting/nester';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from '@/ui/forms/NumberField';
import type { NestingViewState } from './useNesting';

function dimensions(width: number, height: number) {
  return `${formatNumber(width)} × ${formatMm(height)}`;
}

function SheetDrawing({ material, sheet, number }: { material: MaterialLayout; sheet: NestingSheet; number: number }) {
  const { sheetWidth, sheetHeight, trim } = material;
  const fontSize = Math.max(sheetWidth, sheetHeight) * 0.03;
  return (
    <figure className="grid gap-3">
      <svg
        className="mx-auto max-h-[48dvh] w-full"
        viewBox={`0 0 ${sheetWidth} ${sheetHeight}`}
        role="img"
        aria-label={`Rozkrój arkusza ${number}, ${material.name}, ${dimensions(sheetWidth, sheetHeight)}`}
      >
        <rect width={sheetWidth} height={sheetHeight} className="fill-muted" />
        <rect
          x={trim}
          y={trim}
          width={sheetWidth - 2 * trim}
          height={sheetHeight - 2 * trim}
          className="fill-card stroke-muted-foreground"
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
        {sheet.placements.map((part, index) => (
          <g key={part.id}>
            <title>
              {part.label} · {dimensions(part.width, part.height)}
            </title>
            <rect
              x={part.x}
              y={part.y}
              width={part.width}
              height={part.height}
              className="fill-secondary stroke-primary"
              vectorEffect="non-scaling-stroke"
            />
            {part.height >= fontSize && part.width > fontSize * String(index + 1).length && (
              <text
                x={part.x + part.width / 2}
                y={part.y + part.height / 2}
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-secondary-foreground"
                fontSize={Math.min(fontSize, part.height * 0.75)}
              >
                {part.width > fontSize * (part.label.length * 0.65 + 1) ? part.label : index + 1}
              </text>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground text-xs tabular-nums">
        <span>Arkusz {dimensions(sheetWidth, sheetHeight)}</span>
        <span>Okrawanie {formatMm(trim)}</span>
        <span>Rzaz {formatMm(material.kerf)}</span>
      </figcaption>
      <details className="rounded-md border bg-card px-3 py-2 text-sm">
        <summary className="cursor-pointer font-medium">Formatki na arkuszu ({sheet.placements.length})</summary>
        <ol className="mt-2 list-decimal divide-y ps-6">
          {sheet.placements.map((part) => (
            <li key={part.id} className="py-1">
              <div className="flex flex-wrap justify-between gap-x-2">
                <span>{part.label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {dimensions(part.width, part.height)}
                  {part.rotated ? ' · obrót 90°' : ''}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </figure>
  );
}

function materialKey(material: MaterialLayout) {
  return JSON.stringify([material.boardId, material.thickness]);
}

export function NestingPreview({ layouts, retry }: NestingViewState) {
  const [picked, setPicked] = useState('');
  const [index, setIndex] = useState(0);
  const material = layouts?.find((item) => materialKey(item) === picked) ?? layouts?.[0];
  const sheetIndex = material && index < material.sheets.length ? index : 0;
  const sheet = material?.sheets[sheetIndex];
  return (
    <section aria-label="Orientacyjny rozkrój" className="grid content-start gap-4 overflow-y-auto p-4 sm:p-6">
      <h2 className="font-semibold text-lg tracking-tight">Orientacyjny rozkrój</h2>
      {layouts === undefined && (
        <p role="status" className="text-muted-foreground text-sm">
          Obliczanie rozkroju…
        </p>
      )}
      {layouts === null && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm">
            Nie udało się obliczyć rozkroju.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={retry}>
            Spróbuj ponownie
          </Button>
        </div>
      )}
      {layouts?.length === 0 && <p className="text-muted-foreground text-sm">Brak formatek do rozkroju.</p>}
      {material && layouts && (
        <>
          <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="grid min-w-0 gap-1 text-sm">
              Materiał arkusza
              <select
                className={fieldClass}
                value={materialKey(material)}
                onChange={(event) => {
                  setPicked(event.currentTarget.value);
                  setIndex(0);
                }}
              >
                {layouts.map((item) => (
                  <option key={materialKey(item)} value={materialKey(item)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {sheet && (
              <label className="grid gap-1 text-sm">
                Numer arkusza
                <select
                  className={fieldClass}
                  value={sheetIndex}
                  onChange={(event) => setIndex(Number(event.currentTarget.value))}
                >
                  {material.sheets.map((item, i) => (
                    <option key={item.placements[0]?.id} value={i}>
                      {i + 1} z {material.sheets.length}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {material.unplaced.length > 0 && (
            <div className="rounded-md border border-warning p-3 text-sm" role="status">
              <p className="font-medium">Nieumieszczone formatki ({material.unplaced.length})</p>
              <ul className="mt-1 grid gap-1">
                {material.unplaced.map((part) => (
                  <li key={part.id}>
                    {part.label} · {dimensions(part.width, part.height)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {sheet && <SheetDrawing material={material} sheet={sheet} number={sheetIndex + 1} />}
        </>
      )}
    </section>
  );
}
