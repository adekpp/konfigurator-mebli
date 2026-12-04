import { matchesSlidingFillingBoard } from '@/core/catalog/slidingFilling';
import type { Catalog, SlidingDoorSystemData } from '@/core/catalog/types';
import type { EditCommand, FillingInput } from '@/core/edit/commands';
import type { SlidingFrontLayout } from '@/core/engine/types';
import { type FurnitureUnit, MAX_FLEX, MAX_MM, type SlidingFront } from '@/core/model/schema';
import { slidingFillingKey } from '@/core/model/slidingFillingKey';
import { formatMm, formatNumber } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass, NumberField } from './NumberField';

const TYPES = { board: 'Płyta', mirror: 'Lustro', glass: 'Szkło' } as const;
const DEFAULT: FillingInput = { kind: 'board', height: { flex: 1 } };
interface Props {
  front: SlidingFront;
  system: SlidingDoorSystemData;
  catalog: Catalog;
  index: number;
  layout: SlidingFrontLayout | undefined;
  dispatch: (command: EditCommand) => void;
  unit: FurnitureUnit;
}

export function SlidingFillingsForm({ front, system, catalog, index, layout, dispatch, unit }: Props) {
  const baseBoard = unit.materials.fronts ?? unit.materials.carcass;
  const stored = front.leaves[index]?.fillings ?? [];
  const values: FillingInput[] = stored.length ? stored.map(({ id: _id, ...f }) => f) : [DEFAULT];
  const realized = layout?.leaves[index]?.fillings ?? [];
  const boards = catalog.data.boards.filter((b) =>
    (system.boardThicknesses ?? [system.fillingT]).some((t) => matchesSlidingFillingBoard(b, t)),
  );
  const save = (fillings: FillingInput[], materialIndex?: number) =>
    dispatch({
      type: 'setLeafFillings',
      frontId: front.id,
      leafIndex: index,
      fillings,
      ...(materialIndex !== undefined && { materialIndex }),
    });
  const replace = (i: number, f: FillingInput, material = false) =>
    save(
      values.map((old, j) => (i === j ? f : old)),
      material ? i : undefined,
    );
  return (
    <section aria-label={`Wypełnienia skrzydła ${index + 1}`} className="grid gap-3">
      {values.length > 1 && (
        <p className="text-muted-foreground text-xs">
          Kolejność od dołu skrzydła. Ramiaki oddzielają sąsiednie wypełnienia.
        </p>
      )}
      {values.map((f, i) => {
        const offered =
          f.kind === 'board' ? boards : catalog.data.glass.filter((m) => m.kind === f.kind && m.t === system.glassT);
        const actual = realized[i];
        const key = layout && slidingFillingKey(`${layout.partPrefix}/SK${index + 1}-WP`, stored, i);
        const materialId = (f.kind === 'board' && key ? unit.overrides?.[key]?.boardId : undefined) ?? f.materialId;
        return (
          <fieldset key={stored[i]?.id ?? i} className="grid min-w-0 gap-2 rounded-md border p-3">
            <legend className="px-1 text-sm font-medium">Wypełnienie {i + 1}</legend>
            <label className="grid gap-1 text-xs">
              Rodzaj wypełnienia {i + 1}
              <select
                className={fieldClass}
                value={f.kind}
                onChange={(e) =>
                  replace(i, { kind: e.currentTarget.value as FillingInput['kind'], height: f.height }, true)
                }
              >
                {Object.entries(TYPES).map(([k, name]) => (
                  <option key={k} value={k}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs">
              Materiał wypełnienia {i + 1}
              <select
                className={fieldClass}
                value={materialId ?? ''}
                onChange={(e) =>
                  replace(
                    i,
                    {
                      kind: f.kind,
                      height: f.height,
                      ...(e.currentTarget.value && { materialId: e.currentTarget.value }),
                    },
                    true,
                  )
                }
              >
                <option value="">
                  {f.kind === 'board'
                    ? `Z projektu · ${catalog.board(baseBoard)?.name ?? baseBoard}`
                    : `Domyślny · ${offered[0]?.name ?? TYPES[f.kind]}`}
                </option>
                {materialId && !offered.some((m) => m.id === materialId) && (
                  <option value={materialId}>{materialId} · poza systemem</option>
                )}
                {offered.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            {(values.length > 1 || 'mm' in f.height) && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={'mm' in f.height}
                    onChange={(e) =>
                      replace(i, {
                        ...f,
                        height: e.currentTarget.checked
                          ? { mm: Math.max(1, Math.round(actual?.height ?? 400)) }
                          : { flex: 1 },
                      })
                    }
                  />
                  Stała wysokość wypełnienia {i + 1}
                </label>
                {'mm' in f.height ? (
                  <NumberField
                    label={`Wysokość wypełnienia ${i + 1} do cięcia`}
                    min={1}
                    max={MAX_MM}
                    step="any"
                    value={f.height.mm}
                    onCommit={(mm) => replace(i, { ...f, height: { mm } })}
                  />
                ) : (
                  <NumberField
                    label={`Udział w pozostałej wysokości · wypełnienie ${i + 1}`}
                    min={0.01}
                    max={MAX_FLEX}
                    value={f.height.flex}
                    step="any"
                    unitLabel=""
                    onCommit={(flex) => replace(i, { ...f, height: { flex } })}
                  />
                )}
              </>
            )}
            {actual && (
              <p className="text-xs tabular-nums">
                Do cięcia {formatNumber(actual.width)} × {formatMm(actual.height)}
              </p>
            )}
          </fieldset>
        );
      })}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={values.length >= system.maxFillingsPerLeaf}
        onClick={() => {
          const last = values.at(-1) ?? DEFAULT;
          save([...values, { ...last, height: { flex: 1 } }]);
        }}
      >
        Dodaj wypełnienie u góry
      </Button>
      {values.length > 1 && (
        <Button type="button" size="sm" variant="ghost" onClick={() => save(values.slice(0, -1))}>
          Usuń górne wypełnienie
        </Button>
      )}
    </section>
  );
}
