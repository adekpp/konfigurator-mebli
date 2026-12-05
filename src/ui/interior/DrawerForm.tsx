import type { Catalog } from '@/core/catalog/types';
import type { EditCommand, InsertInput } from '@/core/edit/commands';
import type { Diagnostic, InteriorDrawer } from '@/core/engine/types';
import { type Insert, MAX_MM } from '@/core/model/schema';
import { formatBuildDiagnostic, formatMm } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass, NumberField } from '@/ui/forms/NumberField';

type Settings = Extract<InsertInput, { kind: 'drawers' }>;
interface Props {
  cellId: string;
  insert: Extract<Insert, { kind: 'drawers' }> | undefined;
  drawers: readonly InteriorDrawer[];
  diagnostics: readonly Diagnostic[];
  catalog: Catalog;
  dispatch: (command: EditCommand) => void;
}

const initialHeight = { mm: 200 };

export default function DrawerForm({ cellId, insert, drawers, diagnostics, catalog, dispatch }: Props) {
  const set = (next: Settings | null) => dispatch({ type: 'setCellInsert', nodeId: cellId, insert: next });
  const standard = catalog.data.drawerSystems[0];
  if (!insert) {
    if (!standard) return null;
    return (
      <div className="grid gap-2">
        {(['internal', 'external'] as const).map((placement) => (
          <Button
            key={placement}
            type="button"
            variant="outline"
            onClick={() =>
              set({
                kind: 'drawers',
                placement,
                systemId: standard.id,
                nl: 'auto',
                spacer: 'auto',
                items: [{ height: placement === 'external' ? { flex: 1 } : initialHeight }],
              })
            }
          >
            {placement === 'internal' ? 'Dodaj szuflady wewnętrzne' : 'Dodaj szufladę z frontem zewnętrznym'}
          </Button>
        ))}
      </div>
    );
  }
  const { id: _id, items, ...rest } = insert;
  const settings: Settings = { ...rest, items: items.map(({ id: _itemId, ...item }) => item) };
  const update = (patch: Partial<Settings>) => set({ ...settings, ...patch });
  const changeHeight = (index: number, height: Settings['items'][number]['height']) =>
    update({ items: settings.items.map((item, i) => (i === index ? { ...item, height } : item)) });
  const system = catalog.drawerSystem(insert.systemId);
  const first = drawers[0];
  const runner = first && catalog.item(first.runnerItemId);

  return (
    <fieldset className="grid gap-3 border-t pt-3">
      <legend className="font-semibold text-sm">
        {insert.placement === 'external' ? 'Szuflady z frontem zewnętrznym' : 'Szuflady wewnętrzne'}
      </legend>
      <label className="grid gap-1 text-sm">
        Położenie frontu szuflady
        <select
          className={fieldClass}
          value={insert.placement}
          onChange={(e) => update({ placement: e.currentTarget.value === 'external' ? 'external' : 'internal' })}
        >
          <option value="internal">Wewnątrz komory</option>
          <option value="external">Na zewnątrz korpusu</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        System szuflad
        <select
          className={fieldClass}
          value={insert.systemId}
          onChange={(event) => {
            const systemId = event.currentTarget.value;
            const nl = catalog.drawerSystem(systemId)?.variants.some((v) => v.nl === insert.nl) ? insert.nl : 'auto';
            update({ systemId, nl });
          }}
        >
          {!system && <option value={insert.systemId}>{insert.systemId}</option>}
          {catalog.data.drawerSystems.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
      {system?.metal && (
        <p className="text-muted-foreground text-xs">
          Stalowe boki {system.metal.heightClass},{' '}
          {insert.placement === 'internal' ? 'aluminiowy front wewnętrzny i uchwyt' : 'front meblowy z uchwytem'}. Dno
          oraz tył z płyty 16 mm. Minimalna wysokość miejsca {formatMm(system.metal.minSlot)}.
        </p>
      )}
      {system?.undermount && (
        <p className="text-muted-foreground text-xs">
          Prowadnice pod skrzynką. Boki i wpuszczone dno z płyty 16 mm. Obciążenie z szufladą do {system.maxLoadKg} kg.
        </p>
      )}
      {standard && !system && (
        <Button type="button" variant="outline" onClick={() => update({ systemId: standard.id, nl: 'auto' })}>
          Zastosuj {standard.name}
        </Button>
      )}
      <label className="grid gap-1 text-sm">
        Długość prowadnic
        <select
          className={fieldClass}
          value={insert.nl}
          onChange={(event) => {
            const value = event.currentTarget.value;
            update({ nl: value === 'auto' ? 'auto' : Number(value) });
          }}
        >
          <option value="auto">Automatycznie</option>
          {insert.nl !== 'auto' && !system?.variants.some((v) => v.nl === insert.nl) && (
            <option value={insert.nl}>{insert.nl} mm · spoza katalogu</option>
          )}
          {system?.variants.map((v) => (
            <option key={v.itemId} value={v.nl}>
              {v.nl} mm
            </option>
          ))}
        </select>
      </label>
      {insert.placement === 'internal' && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={insert.spacer === 'auto'}
            onChange={(event) => update({ spacer: event.currentTarget.checked ? 'auto' : 0 })}
          />
          Dobierz dystanse do otwarcia drzwi
        </label>
      )}
      {insert.placement === 'internal' && insert.spacer !== 'auto' && (
        <NumberField
          label="Dystans z każdej strony"
          value={insert.spacer}
          min={0}
          max={100}
          step="any"
          onCommit={(spacer) => update({ spacer })}
        />
      )}
      {items.map((item, i) => (
        <div key={item.id} className="grid gap-1">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={'flex' in item.height}
              onChange={(event) => changeHeight(i, event.currentTarget.checked ? { flex: 1 } : initialHeight)}
            />
            Szuflada {i + 1} dzieli pozostałą wysokość
          </label>
          {'mm' in item.height && (
            <NumberField
              label={`Wysokość miejsca na szufladę ${i + 1}`}
              value={item.height.mm}
              min={1}
              max={MAX_MM}
              step="any"
              onCommit={(mm) => changeHeight(i, { mm })}
            />
          )}
        </div>
      ))}
      <div className="grid gap-1">
        <Button
          type="button"
          variant="outline"
          disabled={items.length >= 12}
          onClick={() => update({ items: [...settings.items, { height: initialHeight }] })}
        >
          Dodaj kolejną szufladę
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => (items.length === 1 ? set(null) : update({ items: settings.items.slice(0, -1) }))}
        >
          {items.length === 1 ? 'Usuń szufladę' : 'Usuń ostatnią szufladę'}
        </Button>
      </div>
      {first && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm [&>dd]:text-right">
          <dt>Prowadnica</dt>
          <dd>
            {formatMm(first.nl)}
            {runner?.manufacturerCode && ` · ${runner.manufacturerCode}`}
          </dd>
          <dt>{first.metal ? 'Światło montażowe LW' : 'Szerokość skrzynki'}</dt>
          <dd>{formatMm(first.boxWidth)}</dd>
          {insert.placement === 'internal' && (
            <>
              <dt>Dystans lewy / prawy</dt>
              <dd>
                {formatMm(first.leftSpacer)} / {formatMm(first.rightSpacer)}
              </dd>
            </>
          )}
        </dl>
      )}
      {diagnostics.map((issue) => (
        <p
          key={issue.ruleId}
          className={issue.severity === 'error' ? 'text-destructive text-sm' : 'text-muted-foreground text-xs'}
          role={issue.severity === 'error' ? 'alert' : undefined}
        >
          {typeof issue.params.index === 'number' && <strong>Szuflada {issue.params.index}. </strong>}
          {formatBuildDiagnostic(issue.key, issue.params)}
        </p>
      ))}
    </fieldset>
  );
}
