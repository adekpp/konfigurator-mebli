import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import type { FurnitureUnit } from '@/core/model/schema';
import { pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from './NumberField';

const LEAF_COUNTS = [2, 3, 4, 5, 6, 7, 8] as const;

interface SlidingDoorsFormProps {
  unit: FurnitureUnit;
  catalog: Catalog;
  dispatch: (command: EditCommand) => void;
}

export function SlidingDoorsForm({ unit, catalog, dispatch }: SlidingDoorsFormProps) {
  const copy = pl.configuration;
  const tier = unit.bodies[0]?.tiers[0];
  const front = unit.fronts.find((front) => front.kind === 'sliding' && front.tierId === tier?.id);
  const systems = catalog.data.slidingSystems;
  const firstSystem = systems[0];

  if (front?.kind !== 'sliding') {
    return tier && firstSystem ? (
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          dispatch({
            type: 'addSlidingFront',
            unitId: unit.id,
            tierId: tier.id,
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

  return (
    <div className="grid gap-4">
      <label className="grid gap-1 font-medium text-sm">
        {copy.slidingSystem}
        <select
          className={fieldClass}
          value={front.systemId}
          onChange={(event) =>
            dispatch({ type: 'setSlidingFront', frontId: front.id, patch: { systemId: event.currentTarget.value } })
          }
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
          <option value="auto">{copy.automatic}</option>
          {LEAF_COUNTS.map((count) => (
            <option key={count} value={count}>
              {count}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-h-8 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={front.softClose}
          onChange={(event) =>
            dispatch({ type: 'setSlidingFront', frontId: front.id, patch: { softClose: event.currentTarget.checked } })
          }
        />
        {copy.softClose}
      </label>
    </div>
  );
}
