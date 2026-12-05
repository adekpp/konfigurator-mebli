import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { type FasteningSymbol, fasteningGlyph } from '@/catalog/fasteningSymbols';
import type { AssemblyBlocker } from '@/core/assembly/types';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import { initialNiche } from '@/core/engine/layout/niche';
import { DEFAULT_BACK_GROOVE } from '@/core/engine/parts/groovedBack';
import { type Construction, DimsSchema, type FurnitureUnit } from '@/core/model/schema';
import { hasRearSlidingFront, iterateNodes } from '@/core/model/traverse';
import { pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass, NumberField } from './NumberField';

interface DimensionsFormProps {
  children?: ReactNode;
  unit: FurnitureUnit;
  catalog: Catalog;
  ceilingH: number | null;
  assemblyIssue?: AssemblyBlocker | undefined;
  dispatch: (command: EditCommand) => void;
}

function hasExternalDrawers(node: FurnitureUnit['bodies'][number]['tiers'][number]['interior']): boolean {
  return [...iterateNodes(node)].some(
    (cell) => cell.kind === 'cell' && cell.insert?.kind === 'drawers' && cell.insert.placement === 'external',
  );
}

const DIMENSIONS = ['w', 'h', 'd'] as const;

const CONNECTOR_DRAWINGS = {
  confirmat: 'Konfirmat',
  camHousing: 'Mimośród',
  camBolt: 'Trzpień',
  woodDowel: 'Kołek',
} satisfies Record<FasteningSymbol, string>;

function ConnectorIllustration({ minifix }: { minifix: boolean }) {
  const items = minifix ? (['camHousing', 'camBolt', 'woodDowel'] as const) : (['confirmat'] as const);
  return (
    <figure className="grid gap-2 rounded-md border bg-muted/40 p-2 text-center">
      <div className="flex items-start justify-center gap-1">
        {items.map((symbol) => {
          const glyph = fasteningGlyph(symbol, '#2e443c', symbol === 'woodDowel' ? '#e6c399' : '#cdd9d7');
          const src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 36">${glyph}</svg>`)}`;
          return (
            <div key={symbol} className="min-w-0 max-w-24 flex-1 text-[11px]">
              <img src={src} width={80} height={36} alt="" className="mx-auto" />
              {CONNECTOR_DRAWINGS[symbol]}
            </div>
          );
        })}
      </div>
      <figcaption className="text-muted-foreground text-xs">
        {minifix
          ? 'Trzpień blokuje się w mimośrodzie. Kołek ustala położenie płyt.'
          : 'Wkręt przechodzi przez jedną płytę i wkręca się w czoło drugiej.'}
      </figcaption>
    </figure>
  );
}

export function DimensionsForm({ unit, catalog, ceilingH, assemblyIssue, dispatch, children }: DimensionsFormProps) {
  const topFieldId = useId();
  const copy = pl.configuration;
  const { construction } = unit;
  const setConstruction = (patch: Partial<Construction>) =>
    dispatch({ type: 'setConstruction', unitId: unit.id, construction: { ...construction, ...patch } });
  const base = construction.base;
  const baseKind = base?.kind ?? 'plinth';
  const legs = catalog.data.hardware.filter((item) => item.kind === 'furnitureLeg');
  const footId = base?.legSystemId ?? 'gtv-bd867-100';
  const foot = legs.find((item) => item.id === footId);
  const setFoot = (id: string) => {
    const next = legs.find((item) => item.id === id);
    if (!next) return;
    const h = Math.min(
      next.maxHeight,
      Math.max(next.minHeight, baseKind === 'legs' ? (base?.h ?? next.minHeight) : next.minHeight),
    );
    setConstruction({ base: { kind: 'legs', legSystemId: id, h } });
  };
  const gaps = construction.frontGaps ?? { outer: 2, between: 2 };
  const rearSliding = hasRearSlidingFront(unit);
  const externalDrawers = unit.bodies.some((body) => body.tiers.some((tier) => hasExternalDrawers(tier.interior)));
  const overlayDoors = unit.fronts.some((front) => front.kind === 'hinged' && front.style === 'overlay');
  const typeNames: Record<FurnitureUnit['type'], string> = {
    wardrobe: 'Szafa wolnostojąca',
    builtIn: 'Szafa wnękowa',
    shelving: 'Regał',
    chest: 'Komoda',
    tvUnit: 'Szafka RTV',
  };
  const backKind = construction.back?.kind ?? 'nailed';
  const assembly = construction.assembly;
  const setAssembly = (patch: Partial<NonNullable<Construction['assembly']>>) =>
    setConstruction({ assembly: { mode: 'upright', ...assembly, ...patch } });
  const groove = construction.back?.groove ?? DEFAULT_BACK_GROOVE;

  return (
    <div className="grid gap-6">
      <fieldset className="grid min-w-0 gap-3">
        <legend className="mb-3 font-semibold text-sm">{copy.dimensions}</legend>
        <label className="grid gap-1 font-medium text-sm">
          Rodzaj mebla
          <select
            className={fieldClass}
            value={unit.type}
            onChange={(e) => {
              const unitType = (Object.keys(typeNames) as FurnitureUnit['type'][]).find(
                (key) => key === e.currentTarget.value,
              );
              if (unitType) dispatch({ type: 'setUnitType', unitId: unit.id, unitType });
            }}
          >
            {Object.entries(typeNames)
              .filter(([key]) => key !== 'builtIn' || unit.type === 'builtIn')
              .map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
          </select>
        </label>
        {unit.type === 'builtIn' && (
          <p className="text-sm">
            Wymiary korpusów wynikają z pomiarów w kroku Wnęka. Zmiana rodzaju mebla usuwa pomiary, blendy i wspólne
            drzwi wnęki z torami. Możesz ją cofnąć.
          </p>
        )}
        {(unit.type === 'wardrobe' || (unit.type === 'builtIn' && !unit.niche)) && (
          <Button
            variant="outline"
            type="button"
            onClick={() => dispatch({ type: 'setNiche', unitId: unit.id, niche: initialNiche(unit.dims) })}
          >
            Dopasuj tę szafę do wnęki
          </Button>
        )}
        {unit.type !== 'builtIn' &&
          DIMENSIONS.map((axis) => (
            <NumberField
              key={axis}
              label={copy.dimension[axis]}
              value={unit.dims[axis]}
              min={DimsSchema.shape[axis].minValue ?? 100}
              max={DimsSchema.shape[axis].maxValue ?? 12000}
              onCommit={(value) => dispatch({ type: 'setUnitDims', unitId: unit.id, dims: { [axis]: value } })}
            />
          ))}
        {overlayDoors && (
          <p className="text-muted-foreground text-xs">
            Podana głębokość dotyczy korpusu. Z przodu dolicz grubość drzwi nakładanych i miejsce na uchwyty.
          </p>
        )}
        <NumberField
          label={copy.ceiling}
          value={ceilingH}
          min={1500}
          max={6000}
          onCommit={(ceilingH) => dispatch({ type: 'setRoom', ceilingH })}
          onClear={() => dispatch({ type: 'setRoom', ceilingH: null })}
        />
      </fieldset>
      {children}
      {assemblyIssue && assembly?.mode !== 'upright' && (
        <p className="rounded-md border border-warning/40 bg-warning/10 p-3 text-sm" role="status">
          {assemblyIssue.message}{' '}
          {assemblyIssue.reason === 'standUp' &&
            'Jeśli chcesz złożyć mebel pionowo, sprawdź ustawienia montażu poniżej.'}
        </p>
      )}
      <details className="group rounded-md border" open={assembly?.mode === 'upright' || undefined}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-md p-3 font-medium text-sm focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
          Ustawienia konstrukcji i montażu
          <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="grid gap-5 border-t p-3">
          <fieldset className="grid min-w-0 gap-3 pt-1">
            <legend className="pr-1 font-semibold text-sm">Montaż korpusu</legend>
            <label className="grid gap-1 font-medium text-sm">
              Sposób montażu
              <select
                className={fieldClass}
                value={assembly?.mode ?? 'tilt'}
                onChange={(e) => setAssembly({ mode: e.currentTarget.value === 'upright' ? 'upright' : 'tilt' })}
              >
                <option value="tilt">Na boku, z obrotem korpusu</option>
                <option value="upright">Na stojąco</option>
              </select>
            </label>
            {assembly?.mode === 'upright' && (
              <>
                <p className="text-muted-foreground text-xs">
                  {rearSliding
                    ? 'Każdy korpus składasz osobno i przemieszczasz pionowo na miejsce. Podaj najmniejsze zmierzone prześwity.'
                    : 'Każdy korpus składasz osobno na wolnym stanowisku, następnie przemieszczasz pionowo do ściany. Podaj najmniejsze zmierzone prześwity.'}
                </p>
                {(
                  [
                    ['leftSpace', 'Wolne miejsce z lewej strony korpusu na stanowisku', 12000],
                    ['rightSpace', 'Wolne miejsce z prawej strony korpusu na stanowisku', 12000],
                    ...(unit.construction.connector?.systemId === 'minifix-15-m200'
                      ? [['frontSpace', 'Wolne miejsce przed korpusem na stanowisku', 12000] as const]
                      : []),
                    ['rearSpace', 'Wolne miejsce za korpusem na stanowisku', 12000],
                    ['rearWorkingDepth', 'Miejsce potrzebne osobie i narzędziom do pracy z tyłu', 12000],
                    ['toolSpace', 'Miejsce potrzebne do wkręcenia łącznika z narzędziem', 1000],
                    ...(rearSliding
                      ? []
                      : ([
                          ['anchorSpace', 'Prześwit nad wieńcem potrzebny do zamocowania kątownika przy ścianie', 1000],
                        ] as const)),
                    ['supportHeight', 'Wysokość podparcia nad posadzką na stanowisku', 1000],
                  ] as const
                ).map(([field, label, max]) => (
                  <NumberField
                    key={field}
                    label={label}
                    min={field === 'toolSpace' || field === 'anchorSpace' || field === 'rearWorkingDepth' ? 1 : 0}
                    max={max}
                    value={assembly[field] ?? (field === 'supportHeight' ? 0 : null)}
                    onCommit={(value) => setAssembly({ [field]: value })}
                    onClear={() => {
                      const next = { ...assembly };
                      delete next[field];
                      setConstruction({ assembly: next });
                    }}
                  />
                ))}
                {unit.bodies.some((b) => b.tiers.length > 1) && (
                  <NumberField
                    label="Wysokość osprzętu nad unoszoną nadstawką"
                    min={0}
                    max={3000}
                    value={assembly.liftOverhead ?? null}
                    onCommit={(liftOverhead) => setAssembly({ liftOverhead })}
                    onClear={() => {
                      const next = { ...assembly };
                      delete next.liftOverhead;
                      setConstruction({ assembly: next });
                    }}
                  />
                )}
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 accent-primary"
                    checked={assembly.siteReady ?? false}
                    onChange={(e) => setAssembly({ siteReady: e.currentTarget.checked })}
                  />
                  {rearSliding
                    ? 'Sprawdzono podpory i stężenia, dostęp do uzgodnionych mocowań oraz wolną drogę dla pionowych części, korpusów i sprzętu.'
                    : 'Sprawdzono podpory i stężenia, dostęp do kotew przy ścianie oraz wolną drogę dla pionowych części, korpusów i sprzętu.'}
                </label>
                {assemblyIssue && (
                  <p role="status" className="text-warning text-sm">
                    {assemblyIssue.message}
                  </p>
                )}
              </>
            )}
          </fieldset>
          <fieldset className="grid min-w-0 gap-3 border-t pt-3">
            <legend className="pr-1 font-semibold text-sm">{copy.construction}</legend>
            <div className="grid gap-1">
              <label htmlFor={topFieldId} className="font-medium text-sm">
                Górna płyta
              </label>
              <select
                id={topFieldId}
                className={fieldClass}
                value={construction.top ?? 'between'}
                aria-describedby={`${topFieldId}-description`}
                onChange={(event) =>
                  setConstruction({ top: event.currentTarget.value === 'over' ? 'over' : 'between' })
                }
              >
                <option value="over">Blat na bokach</option>
                <option value="between">Płyta między bokami</option>
              </select>
              <p id={`${topFieldId}-description`} className="text-muted-foreground text-xs">
                {construction.top === 'over'
                  ? `Blat przykrywa górne krawędzie boków.${externalDrawers ? ' Zamknięte fronty szuflad mieszczą się pod blatem.' : ''}`
                  : 'Boki dochodzą do pełnej wysokości mebla. Górna płyta opiera się na łącznikach między bokami.'}
              </p>
            </div>
            <label className="grid gap-1 font-medium text-sm">
              {copy.back}
              <select
                className={fieldClass}
                value={backKind}
                disabled={rearSliding}
                onChange={(event) => {
                  const kind = event.currentTarget.value;
                  if (kind === 'nailed' || kind === 'none' || kind === 'groove')
                    setConstruction({ back: { kind, ...(kind === 'groove' && { groove }) } });
                }}
              >
                <option value="groove">{copy.groove}</option>
                <option value="nailed">{copy.nailed}</option>
                <option value="none">{copy.none}</option>
              </select>
            </label>
            {rearSliding && (
              <p className="text-muted-foreground text-xs">
                Aby dodać plecy, najpierw usuń drzwi od tyłu w kroku Drzwi przesuwne → Tył.
              </p>
            )}
            {backKind === 'groove' &&
              (
                [
                  ['w', 'Szerokość wpustu', 0.1, 20],
                  ['d', 'Głębokość wpustu', 0.1, 15],
                  ['inset', 'Od tylnej krawędzi do wpustu', 0, 50],
                ] as const
              ).map(([field, label, min, max]) => (
                <NumberField
                  key={field}
                  label={label}
                  min={min}
                  max={max}
                  step="any"
                  value={groove[field]}
                  onCommit={(value) =>
                    setConstruction({ back: { kind: 'groove', groove: { ...groove, [field]: value } } })
                  }
                />
              ))}
            <label className="grid gap-1 font-medium text-sm">
              {copy.base}
              <select
                className={fieldClass}
                value={baseKind}
                onChange={(event) => {
                  const kind = event.currentTarget.value;
                  if (kind === 'legs' && legs[0]) setFoot(legs[0].id);
                  else setConstruction({ base: { kind: kind === 'none' ? 'none' : 'plinth' } });
                }}
              >
                <option value="legs">{copy.legs}</option>
                <option value="plinth">{copy.plinth}</option>
                <option value="none">{copy.none}</option>
              </select>
            </label>
            {baseKind === 'legs' && (
              <>
                <label className="grid gap-1 font-medium text-sm">
                  Model nóżek
                  <select className={fieldClass} value={footId} onChange={(e) => setFoot(e.currentTarget.value)}>
                    {!foot && (
                      <option value={base?.legSystemId ?? ''}>{base?.legSystemId ?? 'Wybierz model nóżek'}</option>
                    )}
                    {legs.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {item.manufacturerCode}
                      </option>
                    ))}
                  </select>
                </label>
                {foot && (
                  <NumberField
                    label="Wysokość nóżek"
                    value={base?.h ?? foot.minHeight}
                    min={foot.minHeight}
                    max={foot.maxHeight}
                    step="any"
                    onCommit={(h) => setConstruction({ base: { kind: 'legs', legSystemId: foot.id, h } })}
                  />
                )}
              </>
            )}
            {baseKind === 'plinth' && (
              <>
                <NumberField
                  label={copy.plinthHeight}
                  value={base?.h ?? 100}
                  min={0}
                  max={300}
                  step="any"
                  onCommit={(h) => setConstruction({ base: { kind: 'plinth', ...base, h } })}
                />
                <NumberField
                  label={copy.plinthSetback}
                  value={base?.setback ?? 0}
                  min={0}
                  max={150}
                  step="any"
                  onCommit={(setback) => setConstruction({ base: { kind: 'plinth', ...base, setback } })}
                />
              </>
            )}
            <label className="grid gap-1 font-medium text-sm">
              Złącza korpusu
              <select
                className={fieldClass}
                value={construction.connector?.systemId ?? 'konfirmat-7x50'}
                onChange={(event) =>
                  setConstruction({
                    connector: {
                      systemId: event.currentTarget.value,
                      autoSwitch: construction.connector?.autoSwitch ?? true,
                    },
                  })
                }
              >
                <option value="konfirmat-7x50">Konfirmaty 7 × 50</option>
                <option value="minifix-15-m200">Häfele Minifix 15 z kołkami 8 × 35</option>
              </select>
            </label>
            {construction.top === 'over' && (
              <p className="text-muted-foreground text-xs">Minifix ukrywa łączniki pod blatem.</p>
            )}
            <ConnectorIllustration minifix={construction.connector?.systemId === 'minifix-15-m200'} />
            {rearSliding ? (
              <p className="text-muted-foreground text-xs">Sposób mocowania wpisz w kroku Drzwi przesuwne → Tył.</p>
            ) : (
              <label className="flex min-h-8 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={construction.wallFixing ?? true}
                  onChange={(event) => setConstruction({ wallFixing: event.currentTarget.checked })}
                />
                {copy.wallFixing}
              </label>
            )}
            {(unit.type === 'chest' || unit.type === 'tvUnit' || construction.frontGaps || externalDrawers) && (
              <fieldset className="grid gap-3">
                <legend className="font-medium text-sm">Szczeliny frontów</legend>
                {(
                  [
                    ['outer', 'Szczelina przy obrysie korpusu'],
                    ['between', 'Szczelina między frontami'],
                  ] as const
                ).map(([key, label]) => (
                  <NumberField
                    key={key}
                    label={label}
                    value={gaps[key]}
                    min={0}
                    max={10}
                    step="any"
                    onCommit={(v) => setConstruction({ frontGaps: { ...gaps, [key]: v } })}
                  />
                ))}
              </fieldset>
            )}
          </fieldset>
        </div>
      </details>
    </div>
  );
}
