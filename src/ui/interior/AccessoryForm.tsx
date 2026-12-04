import type { AccessoryKit, Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import { defaultAccessoryOffset } from '@/core/engine/layout/accessories';
import type { Diagnostic, InteriorAccessory } from '@/core/engine/types';
import type { Insert } from '@/core/model/schema';
import { formatBuildDiagnostic, formatMm } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass, NumberField } from '@/ui/forms/NumberField';

type Stored = Extract<Insert, { kind: 'shoeRack' | 'trouserRack' | 'lift' }>;
interface Props {
  cellId: string;
  height: number;
  insert: Stored | undefined;
  placement: InteriorAccessory | undefined;
  catalog: Catalog;
  issues: readonly Diagnostic[];
  dispatch: (command: EditCommand) => void;
}
export default function AccessoryForm({ cellId, height, insert, placement, catalog, issues, dispatch }: Props) {
  const kits = catalog.data.hardware.filter((item): item is AccessoryKit => item.kind === 'accessoryKit');
  const current = kits.find((k) => k.id === insert?.systemId && k.spec.type === insert.kind);
  return (
    <fieldset className="grid gap-2 border-t pt-3">
      <legend className="font-semibold text-sm">Wyposażenie garderoby</legend>
      <label className="grid gap-1 text-sm">
        Zestaw wyposażenia
        <select
          className={fieldClass}
          value={insert?.systemId ?? ''}
          onChange={(event) => {
            const kit = kits.find((k) => k.id === event.currentTarget.value);
            dispatch({
              type: 'setCellInsert',
              nodeId: cellId,
              insert: kit
                ? {
                    kind: kit.spec.type,
                    systemId: kit.id,
                    ...(kit.spec.type === insert?.kind && insert.params && { params: insert.params }),
                  }
                : null,
            });
          }}
        >
          <option value="">Brak</option>
          {!current && insert && <option value={insert.systemId}>Pozycja z projektu · {insert.systemId}</option>}
          {kits.map((kit) => (
            <option key={kit.id} value={kit.id}>
              {kit.name} · {kit.manufacturerCode}
            </option>
          ))}
        </select>
      </label>
      {current && insert && (
        <>
          <p className="text-muted-foreground text-xs">
            Światło montażowe {current.minWidth}–{current.maxWidth} mm.{' '}
            {current.spec.type === 'lift'
              ? `Udźwig ${current.spec.loadKg} kg. Oś w połowie głębokości korpusu.`
              : `Głębokość zabudowy od ${current.spec.minDepth} mm. Pełny wysuw ${current.spec.extension} mm.`}
          </p>
          <NumberField
            label={current.spec.type === 'lift' ? 'Odstęp poniżej stropu komory' : 'Spód zestawu nad dnem komory'}
            value={insert.params?.offset ?? defaultAccessoryOffset(current, height)}
            min={current.spec.type === 'lift' ? current.spec.headroom : 0}
            max={Math.max(height, current.spec.type === 'lift' ? current.spec.headroom : 0)}
            step="any"
            onClear={() => {
              const params = { ...insert.params };
              delete params.offset;
              dispatch({
                type: 'setCellInsert',
                nodeId: cellId,
                insert: { kind: insert.kind, systemId: current.id, params },
              });
            }}
            onCommit={(offset) =>
              dispatch({
                type: 'setCellInsert',
                nodeId: cellId,
                insert: { kind: insert.kind, systemId: current.id, params: { ...insert.params, offset } },
              })
            }
          />
          {placement && (
            <p className="text-xs">
              Miejsce na ruch przed meblem: {formatMm(placement.frontClearance)}. W widoku 3D wybierz wyposażenie i
              włącz pozycję roboczą.
            </p>
          )}
          {current.spec.type === 'lift' && (
            <NumberField
              label="Planowane obciążenie windy"
              value={insert.params?.load ?? null}
              min={0}
              max={current.spec.loadKg}
              step="any"
              unitLabel="kg"
              onClear={() => {
                const params = { ...insert.params };
                delete params.load;
                dispatch({
                  type: 'setCellInsert',
                  nodeId: cellId,
                  insert: { kind: insert.kind, systemId: current.id, params },
                });
              }}
              onCommit={(load) =>
                dispatch({
                  type: 'setCellInsert',
                  nodeId: cellId,
                  insert: { kind: insert.kind, systemId: current.id, params: { ...insert.params, load } },
                })
              }
            />
          )}
          {issues.some((i) => i.key === 'accessory.params') && (
            <Button
              variant="outline"
              type="button"
              onClick={() =>
                dispatch({
                  type: 'setCellInsert',
                  nodeId: cellId,
                  insert: {
                    kind: insert.kind,
                    systemId: current.id,
                    params: Object.fromEntries(
                      Object.entries(insert.params ?? {}).filter(
                        ([k]) => k === 'offset' || (k === 'load' && current.spec.type === 'lift'),
                      ),
                    ),
                  },
                })
              }
            >
              Usuń parametry spoza tego modelu
            </Button>
          )}
        </>
      )}
      {issues.map((issue) => (
        <p key={issue.ruleId} className="text-destructive text-xs" role="status">
          {formatBuildDiagnostic(issue.key, issue.params)}
        </p>
      ))}
    </fieldset>
  );
}
