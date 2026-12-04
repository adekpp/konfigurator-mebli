import { useId, useRef, useState } from 'react';
import type { EditCommand } from '@/core/edit/commands';
import { checkRemoveTier, checkTopTier } from '@/core/edit/topTiers';
import type { Precision } from '@/core/model/cuttingService';
import { MAX_TIERS } from '@/core/model/schema';
import { editRefusalMessage, formatMm } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import type { EditorModule } from '@/ui/modules';
import { fieldClass } from './NumberField';

export function TopTierActions({
  active: { unit, body, tier },
  precision,
  dispatch,
}: {
  active: EditorModule;
  precision: Precision;
  dispatch: (command: EditCommand) => void;
}) {
  const [heightText, setHeightText] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const unitId = unit.id;
  const bodyId = body.id;
  const height = Number(heightText);
  const editing = heightText !== null;
  const valid = height > 0 && Number.isSafeInteger(height);
  const removable = body.tiers.length > 1 && (tier.id === body.tiers[0]?.id ? body.tiers.at(-1) : tier);
  const removal = removable && checkRemoveTier(unit, bodyId, removable.id, precision);
  const index = removable ? body.tiers.indexOf(removable) : 0;
  return (
    <div className="grid gap-2">
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        aria-expanded={editing}
        aria-controls={editing ? id : undefined}
        disabled={body.tiers.length >= MAX_TIERS}
        onClick={() => setHeightText(editing ? null : String(Math.min(400, Math.floor(unit.dims.h / 2))))}
      >
        Dodaj nadstawkę
      </Button>
      {editing && (
        <fieldset id={id} className="grid min-w-0 gap-3 rounded-md border p-3">
          <legend className="px-1 font-medium text-sm">Jak dodać nadstawkę?</legend>
          <label className="grid gap-1 font-medium text-sm">
            Wysokość nadstawki
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={heightText}
                onChange={(event) => setHeightText(event.currentTarget.value)}
                aria-label="Wysokość nadstawki"
                aria-invalid={!valid || undefined}
                className={fieldClass}
              />
              <span className="font-normal text-muted-foreground text-xs">mm</span>
            </span>
          </label>
          {!valid && (
            <p className="text-sm" role="status">
              Podaj dodatnią wysokość w pełnych milimetrach.
            </p>
          )}
          {(['keep', 'grow'] as const).map((mode) => {
            const plan = valid ? checkTopTier(unit, bodyId, height, mode, precision) : null;
            const reason = plan && !plan.ok ? editRefusalMessage(plan.refusal) : null;
            return (
              <div key={mode} className="grid gap-1">
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full flex-col items-start gap-0.5 whitespace-normal px-3 py-2 text-left"
                  disabled={!plan?.ok}
                  aria-describedby={reason ? id + mode : undefined}
                  onClick={() => dispatch({ type: 'addTopTier', unitId, bodyId, height, mode })}
                >
                  {mode === 'keep' ? 'Zachowaj wysokość szafy' : 'Powiększ szafę'}
                  {plan?.ok && (
                    <span className="text-muted-foreground text-xs">{formatMm(plan.totalHeight)} łącznie</span>
                  )}
                </Button>
                {reason && (
                  <p id={id + mode} className="text-muted-foreground text-xs">
                    {reason}
                  </p>
                )}
              </div>
            );
          })}
          {unit.bodies.length > 1 && unit.type !== 'builtIn' && (
            <p className="text-muted-foreground text-xs">Powiększenie szafy podniesie także sąsiednie bryły.</p>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setHeightText(null);
              trigger.current?.focus();
            }}
          >
            Anuluj
          </Button>
        </fieldset>
      )}
      {!editing && removable && removal && (
        <>
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            disabled={!removal.ok}
            aria-describedby={`${id}-remove`}
            onClick={() => dispatch({ type: 'removeTier', unitId, bodyId, tierId: removable.id })}
          >
            Usuń nadstawkę{body.tiers.length > 2 && ` K${index + 1}`}
          </Button>
          <p id={`${id}-remove`} className="text-muted-foreground text-xs">
            {removal.ok
              ? `Po usunięciu nadstawki z wyposażeniem wysokość szafy wyniesie ${formatMm(removal.totalHeight)}. Możesz cofnąć tę zmianę.`
              : editRefusalMessage(removal.refusal)}
            {removal.ok && removal.keptHeight && ' Pozostałe wymiary wymagają zachowania tej wysokości.'}
          </p>
        </>
      )}
    </div>
  );
}
