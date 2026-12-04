import type { EditCommand } from '@/core/edit/commands';
import { initialNiche } from '@/core/engine/layout/niche';
import { DEFAULT_BACK_GROOVE } from '@/core/engine/parts/groovedBack';
import { type Construction, DimsSchema, type FurnitureUnit } from '@/core/model/schema';
import { pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass, NumberField } from './NumberField';

interface DimensionsFormProps {
  unit: FurnitureUnit;
  ceilingH: number | null;
  assemblyIssue?: string | undefined;
  dispatch: (command: EditCommand) => void;
}

const DIMENSIONS = ['w', 'h', 'd'] as const;

export function DimensionsForm({ unit, ceilingH, assemblyIssue, dispatch }: DimensionsFormProps) {
  const copy = pl.configuration;
  const { construction } = unit;
  const setConstruction = (patch: Partial<Construction>) =>
    dispatch({ type: 'setConstruction', unitId: unit.id, construction: { ...construction, ...patch } });
  const base = construction.base;
  const baseKind = base?.kind ?? 'plinth';
  const backKind = construction.back?.kind ?? 'nailed';
  const assembly = construction.assembly;
  const setAssembly = (patch: Partial<NonNullable<Construction['assembly']>>) =>
    setConstruction({ assembly: { mode: 'upright', ...assembly, ...patch } });
  const groove = construction.back?.groove ?? DEFAULT_BACK_GROOVE;

  return (
    <div className="grid gap-6">
      <fieldset className="grid min-w-0 gap-3">
        <legend className="mb-3 font-semibold text-sm">{copy.dimensions}</legend>
        {unit.type === 'builtIn' && <p className="text-sm">Wymiary korpusów wynikają z pomiarów w kroku Wnęka.</p>}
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
        <NumberField
          label={copy.ceiling}
          value={ceilingH}
          min={1500}
          max={6000}
          onCommit={(ceilingH) => dispatch({ type: 'setRoom', ceilingH })}
          onClear={() => dispatch({ type: 'setRoom', ceilingH: null })}
        />
      </fieldset>
      <fieldset className="grid min-w-0 gap-3 border-t pt-3">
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
              Każdy korpus składasz osobno na wolnym stanowisku, następnie przemieszczasz pionowo do ściany. Podaj
              najmniejsze zmierzone prześwity.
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
                ['anchorSpace', 'Prześwit nad wieńcem potrzebny do zamocowania kątownika przy ścianie', 1000],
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
              Sprawdzono podpory i stężenia, dostęp do kotew przy ścianie oraz wolną drogę dla pionowych części,
              korpusów i sprzętu.
            </label>
            {assemblyIssue && (
              <p role="status" className="text-warning text-sm">
                {assemblyIssue}
              </p>
            )}
          </>
        )}
      </fieldset>
      <fieldset className="grid min-w-0 gap-3 border-t pt-3">
        <legend className="pr-1 font-semibold text-sm">{copy.construction}</legend>
        <label className="grid gap-1 font-medium text-sm">
          {copy.back}
          <select
            className={fieldClass}
            value={backKind}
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
              onCommit={(value) => setConstruction({ back: { kind: 'groove', groove: { ...groove, [field]: value } } })}
            />
          ))}
        <label className="grid gap-1 font-medium text-sm">
          {copy.base}
          <select
            className={fieldClass}
            value={baseKind}
            onChange={(event) =>
              setConstruction({ base: { kind: event.currentTarget.value === 'none' ? 'none' : 'plinth' } })
            }
          >
            {baseKind === 'legs' && <option value="legs">{copy.legs}</option>}
            <option value="plinth">{copy.plinth}</option>
            <option value="none">{copy.none}</option>
          </select>
        </label>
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
        <label className="flex min-h-8 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={construction.wallFixing ?? true}
            onChange={(event) => setConstruction({ wallFixing: event.currentTarget.checked })}
          />
          {copy.wallFixing}
        </label>
      </fieldset>
    </div>
  );
}
