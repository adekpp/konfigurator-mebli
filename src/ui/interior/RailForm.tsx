import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import { DEFAULT_GARMENT_DEPTH, DEFAULT_GARMENT_HEIGHT, type InteriorRail } from '@/core/engine/layout/rail';
import type { Diagnostic } from '@/core/engine/types';
import type { Box3 } from '@/core/geometry/vec';
import type { RailInsert } from '@/core/model/schema';
import { diagnosticFingerprint } from '@/core/validation/acceptance';
import { formatBuildDiagnostic, formatMm } from '@/i18n/pl';
import { fieldClass, NumberField } from '@/ui/forms/NumberField';

const ARRANGEMENTS = {
  single: 'Jeden drążek',
  frontBack: 'Dwa obok siebie (przód i tył)',
  upperLower: 'Dwa jeden nad drugim (góra i dół)',
  both: 'Cztery (przód i tył, góra i dół)',
};

type RailSettings = Pick<RailInsert, 'arrangement' | 'axisBelowTop' | 'garmentDepth' | 'garmentHeight'>;
type RailPatch = { [Key in keyof RailSettings]?: RailSettings[Key] | undefined };

interface RailFormProps {
  rail: RailInsert | undefined;
  placed: readonly InteriorRail[];
  diagnostics: readonly Diagnostic[];
  cellId: string;
  bounds: Box3;
  catalog: Catalog;
  dispatch: (command: EditCommand) => void;
}

export function RailForm({ rail, placed, diagnostics, cellId, bounds, catalog, dispatch }: RailFormProps) {
  const first = placed[0];
  const lower = placed.find(({ level }) => level === 'lower');

  function save(patch: RailPatch, systemId = rail?.systemId) {
    const { arrangement, axisBelowTop, garmentDepth, garmentHeight } = { ...rail, ...patch };
    dispatch({
      type: 'setCellInsert',
      nodeId: cellId,
      insert: systemId
        ? {
            kind: 'rail',
            systemId,
            ...(arrangement && { arrangement }),
            ...(axisBelowTop !== undefined && { axisBelowTop }),
            ...(garmentDepth !== undefined && { garmentDepth }),
            ...(garmentHeight !== undefined && { garmentHeight }),
          }
        : null,
    });
  }

  return (
    <div className="grid gap-3 border-t pt-3">
      <label className="grid gap-1 font-medium text-sm">
        Drążek
        <select
          className={fieldClass}
          value={rail?.systemId ?? ''}
          onChange={(event) => save({ axisBelowTop: undefined }, event.currentTarget.value)}
        >
          <option value="">Brak</option>
          {rail && !catalog.rail(rail.systemId) && <option value={rail.systemId}>{rail.systemId}</option>}
          {catalog.data.rails.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {rail && (
        <>
          <label className="grid gap-1 font-medium text-sm">
            Układ drążków
            <select
              className={fieldClass}
              value={rail.arrangement ?? 'single'}
              onChange={(event) => {
                const choice = event.currentTarget.value as keyof typeof ARRANGEMENTS;
                save({ arrangement: choice === 'single' ? undefined : choice });
              }}
            >
              {Object.entries(ARRANGEMENTS).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {first?.hangingDepth !== undefined && (
            <p className="text-muted-foreground text-xs">
              Na jeden rząd w głąb komory przypada {formatMm(first.hangingDepth)}.
            </p>
          )}
          {lower && first && (
            <p className="text-muted-foreground text-xs">
              Pod górnym drążkiem jest {formatMm(first.hangingHeight)}, a pod dolnym {formatMm(lower.hangingHeight)}.
            </p>
          )}
          <NumberField
            label="Oś drążka poniżej stropu"
            value={
              rail.axisBelowTop ??
              (first ? bounds.max.y - first.from.y : catalog.rail(rail.systemId)?.axisBelowShelf) ??
              null
            }
            min={20}
            max={Math.max(20, Math.min(200, Math.floor(bounds.max.y - bounds.min.y)))}
            step="any"
            onCommit={(axisBelowTop) => save({ axisBelowTop })}
            onClear={() => save({ axisBelowTop: undefined })}
          />
          <details className="grid gap-2 rounded-md border p-2" open={rail.arrangement ? true : undefined}>
            <summary className="cursor-pointer font-medium text-sm">Wymiary ubrań na wieszakach</summary>
            <div className="mt-2 grid gap-2">
              <p className="text-muted-foreground text-xs">
                Wysokość zmierz od spodu drążka do dołu ubrania, a głębokość od przodu do tyłu wraz z wieszakiem.
              </p>
              <NumberField
                label="Głębokość jednego rzędu ubrań"
                value={rail.garmentDepth ?? DEFAULT_GARMENT_DEPTH}
                min={1}
                max={6000}
                step="any"
                onCommit={(garmentDepth) => save({ garmentDepth })}
                onClear={() => save({ garmentDepth: undefined })}
              />
              <NumberField
                label="Wysokość ubrania pod drążkiem"
                value={rail.garmentHeight ?? DEFAULT_GARMENT_HEIGHT}
                min={1}
                max={6000}
                step="any"
                onCommit={(garmentHeight) => save({ garmentHeight })}
                onClear={() => save({ garmentHeight: undefined })}
              />
            </div>
          </details>
          {diagnostics.length > 0 && (
            <ul className="grid gap-1" role="status">
              {diagnostics.map((issue) => (
                <li
                  key={diagnosticFingerprint(issue)}
                  className={issue.severity === 'error' ? 'text-destructive text-xs' : 'text-warning text-xs'}
                >
                  {formatBuildDiagnostic(issue.key, issue.params)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
