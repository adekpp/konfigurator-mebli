import type { EditCommand } from '@/core/edit/commands';
import type { BuildResult } from '@/core/engine/types';
import { MAX_BODIES, MAX_FLEX, MAX_MM, MAX_TIERS, type Size } from '@/core/model/schema';
import { formatBuildDiagnostic, formatMm } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import type { EditorModule } from '@/ui/modules';
import { fieldClass, NumberField } from './NumberField';

function ModuleSize({
  label,
  size,
  extent,
  onChange,
}: {
  label: string;
  size: Size;
  extent: number;
  onChange: (size: Size) => void;
}) {
  const fixed = 'mm' in size;
  return (
    <div className="grid gap-2">
      <label className="grid gap-1 font-medium text-sm">
        {label} · sposób podziału
        <select
          className={fieldClass}
          value={fixed ? 'mm' : 'flex'}
          onChange={(event) => onChange(event.currentTarget.value === 'mm' ? { mm: extent } : { flex: 1 })}
        >
          <option value="flex">Proporcja pozostałego miejsca</option>
          <option value="mm">Stały wymiar</option>
        </select>
      </label>
      <NumberField
        label={fixed ? label : `${label} · udział`}
        value={fixed ? size.mm : size.flex}
        min={0.001}
        max={fixed ? MAX_MM : MAX_FLEX}
        step="any"
        unitLabel={fixed ? 'mm' : ''}
        onCommit={(value) => onChange(fixed ? { mm: value } : { flex: value })}
      />
    </div>
  );
}

export function ModulesForm({
  active,
  design,
  dispatch,
}: {
  active: EditorModule;
  design: BuildResult;
  dispatch: (command: EditCommand) => void;
}) {
  const { unit, body, tier, code } = active;
  const { bounds } = design.modules.find(({ tierId }) => tierId === tier.id) ?? {};
  const width = bounds && bounds.max.x - bounds.min.x;
  const height = bounds && bounds.max.y - bounds.min.y;
  const unitId = unit.id;
  const bodyId = body.id;
  return (
    <fieldset className="grid min-w-0 gap-3 border-t pt-3">
      <legend className="pr-1 font-semibold text-sm">Bryły i nadstawki</legend>
      <p className="text-sm">
        {code}
        {width !== undefined && height !== undefined && ` · ${formatMm(width)} × ${formatMm(height)}`}
      </p>
      {(unit.bodies.length > 1 || 'mm' in body.width) && (
        <ModuleSize
          label="Szerokość bryły"
          extent={width ?? Math.round(unit.dims.w / unit.bodies.length)}
          size={body.width}
          onChange={(width) => dispatch({ type: 'setBodyWidth', unitId, bodyId, width })}
        />
      )}
      {(body.tiers.length > 1 || 'mm' in tier.height) && (
        <ModuleSize
          label="Wysokość poziomu"
          extent={height ?? Math.round(unit.dims.h / body.tiers.length)}
          size={tier.height}
          onChange={(height) => dispatch({ type: 'setTierHeight', unitId, bodyId, tierId: tier.id, height })}
        />
      )}
      {design.diagnostics
        .filter(
          ({ key, targets }) =>
            (key === 'carcass.widthSplit' || key === 'carcass.heightSplit') &&
            targets.nodes?.some((id) => id === unitId || id === bodyId),
        )
        .map((issue) => (
          <p role="alert" key={issue.key} className="text-destructive text-sm">
            {formatBuildDiagnostic(issue.key, issue.params)}
          </p>
        ))}
      <Button
        type="button"
        variant="outline"
        disabled={unit.bodies.length >= MAX_BODIES}
        onClick={() => dispatch({ type: 'addBody', unitId })}
      >
        Dodaj bryłę z prawej
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={body.tiers.length >= MAX_TIERS}
        onClick={() => dispatch({ type: 'addTier', unitId, bodyId })}
      >
        Dodaj nadstawkę
      </Button>
    </fieldset>
  );
}
